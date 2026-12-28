import React, { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { Volume2, Eye, Layers, Maximize2 } from 'lucide-react';
import { LanguageCode, ListenerInterpretation, ListenerOutcome, SimulationResult } from '../types/simulation';
import { playCharacterTTS } from '../api/client';

interface Level1PhaserMapProps {
  simulation: SimulationResult | null;
  replayTrigger: number;
  language: LanguageCode;
}

interface GridPoint {
  gx: number;
  gy: number;
}

// Logical isometric grid coordinates (0..9, 0..7)
const NODE_COORDS: Record<string, GridPoint> = {
  start: { gx: 1, gy: 5.5 },
  chai_stall: { gx: 2.3, gy: 5.5 },
  medical_store_1: { gx: 3.8, gy: 5.5 },
  kirana_lane: { gx: 3.8, gy: 2.2 },
  bakery_corner: { gx: 4.5, gy: 2.2 },
  junction_mid: { gx: 5.3, gy: 5.5 },
  medical_store_2: { gx: 6.8, gy: 5.5 },
  hostel_lane: { gx: 7.4, gy: 3.8 },
  hostel_gate: { gx: 7.4, gy: 2.0 },
  park_deadend: { gx: 8.6, gy: 4.2 },
  highway_exit: { gx: 8.9, gy: 5.5 },
  dead_end: { gx: 8.6, gy: 5.5 },
};

function resolveNodeCoord(nodeId: string): GridPoint {
  const key = nodeId.toLowerCase().trim();
  if (NODE_COORDS[key]) return NODE_COORDS[key];
  if (key.includes('hostel_gate')) return NODE_COORDS.hostel_gate;
  if (key.includes('hostel_lane')) return NODE_COORDS.hostel_lane;
  if (key.includes('medical') && (key.includes('2') || key.includes('second'))) return NODE_COORDS.medical_store_2;
  if (key.includes('medical')) return NODE_COORDS.medical_store_1;
  if (key.includes('bakery')) return NODE_COORDS.bakery_corner;
  if (key.includes('park')) return NODE_COORDS.park_deadend;
  if (key.includes('highway')) return NODE_COORDS.highway_exit;
  if (key.includes('kirana')) return NODE_COORDS.kirana_lane;
  if (key.includes('chai')) return NODE_COORDS.chai_stall;
  if (key.includes('junction') || key.includes('mid')) return NODE_COORDS.junction_mid;
  if (key.includes('start')) return NODE_COORDS.start;
  return NODE_COORDS.junction_mid;
}

interface IsometricCanvasProps {
  pathNodes: string[];
  outcome?: ListenerOutcome;
  replayTrigger: number;
  height: number;
  compact?: boolean;
}

const IsometricCanvas: React.FC<IsometricCanvasProps> = ({
  pathNodes,
  outcome,
  replayTrigger,
  height,
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = Math.max(el.clientWidth || (compact ? 320 : 860), 260);
    const tileW = compact ? 36 : 64;
    const tileH = compact ? 18 : 32;
    const originX = width * 0.45;
    const originY = compact ? height * 0.14 : height * 0.13;

    const toIso = (gx: number, gy: number) => ({
      x: originX + (gx - gy) * (tileW / 2),
      y: originY + (gx + gy) * (tileH / 2),
    });

    class NeighbourhoodScene extends Phaser.Scene {
      private rider?: Phaser.GameObjects.Container;
      private trailGraphics?: Phaser.GameObjects.Graphics;
      private pedestrians: Array<{ sprite: Phaser.GameObjects.Container; baseGx: number; baseGy: number; phase: number }> = [];
      private flagGlow?: Phaser.GameObjects.Arc;

      constructor() {
        super({ key: 'NeighbourhoodScene' });
      }

      create() {
        this.cameras.main.setBackgroundColor('#F5EBDC');
        this.drawGroundAndRoads();
        this.drawBuildings();
        this.drawHostelFlag();
        this.spawnPedestrians();
        this.trailGraphics = this.add.graphics();
        this.spawnRider();
        if (pathNodes.length > 0) {
          this.animateRiderAlongPath(pathNodes);
        }
      }

      private drawIsoDiamond(
        g: Phaser.GameObjects.Graphics,
        gx: number,
        gy: number,
        wTiles: number,
        hTiles: number,
        fillColor: number,
        strokeColor?: number,
        alpha = 1
      ) {
        const p1 = toIso(gx, gy);
        const p2 = toIso(gx + wTiles, gy);
        const p3 = toIso(gx + wTiles, gy + hTiles);
        const p4 = toIso(gx, gy + hTiles);
        g.fillStyle(fillColor, alpha);
        g.beginPath();
        g.moveTo(p1.x, p1.y);
        g.lineTo(p2.x, p2.y);
        g.lineTo(p3.x, p3.y);
        g.lineTo(p4.x, p4.y);
        g.closePath();
        g.fillPath();
        if (strokeColor !== undefined) {
          g.lineStyle(1, strokeColor, 0.45);
          g.strokePath();
        }
      }

      private drawIsoBox(
        gx: number,
        gy: number,
        w: number,
        d: number,
        boxH: number,
        topColor: number,
        leftColor: number,
        rightColor: number,
        label?: string,
        badgeColor?: string
      ) {
        const g = this.add.graphics();
        const p1 = toIso(gx, gy);
        const p2 = toIso(gx + w, gy);
        const p3 = toIso(gx + w, gy + d);
        const p4 = toIso(gx, gy + d);

        // Top face
        g.fillStyle(topColor, 1);
        g.beginPath();
        g.moveTo(p1.x, p1.y - boxH);
        g.lineTo(p2.x, p2.y - boxH);
        g.lineTo(p3.x, p3.y - boxH);
        g.lineTo(p4.x, p4.y - boxH);
        g.closePath();
        g.fillPath();
        g.lineStyle(1, 0x1f1b18, 0.2);
        g.strokePath();

        // Left face (p4 -> p3)
        g.fillStyle(leftColor, 1);
        g.beginPath();
        g.moveTo(p4.x, p4.y - boxH);
        g.lineTo(p3.x, p3.y - boxH);
        g.lineTo(p3.x, p3.y);
        g.lineTo(p4.x, p4.y);
        g.closePath();
        g.fillPath();

        // Right face (p3 -> p2)
        g.fillStyle(rightColor, 1);
        g.beginPath();
        g.moveTo(p3.x, p3.y - boxH);
        g.lineTo(p2.x, p2.y - boxH);
        g.lineTo(p2.x, p2.y);
        g.lineTo(p3.x, p3.y);
        g.closePath();
        g.fillPath();

        if (label) {
          const topCenter = toIso(gx + w * 0.5, gy + d * 0.5);
          const fontSize = compact ? '9px' : '11px';
          const txt = this.add
            .text(topCenter.x, topCenter.y - boxH - (compact ? 10 : 14), label, {
              fontFamily: 'Outfit, sans-serif',
              fontSize,
              fontStyle: 'bold',
              color: '#FFFDF8',
              backgroundColor: badgeColor || '#1F1B18',
              padding: { x: compact ? 4 : 6, y: compact ? 2 : 3 },
            })
            .setOrigin(0.5);
          txt.setDepth(20);
        }
      }

      private drawGroundAndRoads() {
        const g = this.add.graphics();
        // Base warm sandstone ground
        this.drawIsoDiamond(g, 0, 0, 9.5, 7.5, 0xefe3ce, 0xd8c6aa);

        // Main horizontal asphalt road (gy: 5..6)
        this.drawIsoDiamond(g, 0.3, 5.0, 8.8, 1.0, 0x2e353b, 0x1f2428);

        // Left branch 1: Kirana Lane (after Medical Store 1)
        this.drawIsoDiamond(g, 3.4, 1.6, 0.85, 3.4, 0x3a4249, 0x1f2428);

        // Left branch 2: Hostel Lane (after Medical Store 2)
        this.drawIsoDiamond(g, 6.9, 1.5, 0.9, 3.5, 0x2e353b, 0x1f2428);

        // Dashed center road markings
        g.lineStyle(compact ? 1.2 : 2, 0xf6d365, 0.75);
        for (let gx = 0.6; gx < 8.6; gx += 0.7) {
          const a = toIso(gx, 5.5);
          const b = toIso(gx + 0.35, 5.5);
          g.lineBetween(a.x, a.y, b.x, b.y);
        }

        // Intersection zebras
        const j1 = toIso(3.8, 5.05);
        const j2 = toIso(7.35, 5.05);
        g.fillStyle(0xfaf4e8, 0.4);
        g.fillCircle(j1.x, j1.y, compact ? 2 : 3.5);
        g.fillCircle(j2.x, j2.y, compact ? 2 : 3.5);
      }

      private drawBuildings() {
        const hScale = compact ? 0.62 : 1;

        // Chai Stall (warm saffron awning)
        this.drawIsoBox(
          1.8,
          6.2,
          1.0,
          0.9,
          20 * hScale,
          0xe89829,
          0xc85a32,
          0xa64420,
          compact ? 'Chai' : 'Chai Stall',
          '#B45309'
        );

        // Medical Store 1
        this.drawIsoBox(
          3.3,
          6.2,
          1.1,
          0.95,
          28 * hScale,
          0xf8fafc,
          0x16803c,
          0x14532d,
          'Medical Store 1',
          '#16803C'
        );

        // Kirana Store (up Kirana Lane)
        this.drawIsoBox(
          2.2,
          1.9,
          1.0,
          0.9,
          24 * hScale,
          0xf59e0b,
          0xc85a32,
          0x9a3412,
          compact ? 'Kirana' : 'Sharma Kirana',
          '#C85A32'
        );

        // Medical Store 2
        this.drawIsoBox(
          6.2,
          6.2,
          1.15,
          0.95,
          30 * hScale,
          0xf8fafc,
          0x0d9488,
          0x115e59,
          'Medical Store 2',
          '#0F766E'
        );

        // Hostel Building (near Hostel Gate)
        this.drawIsoBox(
          8.0,
          1.4,
          1.2,
          1.1,
          36 * hScale,
          0xe2d5be,
          0xb45309,
          0x78350f,
          compact ? 'Hostel' : 'Boys Hostel',
          '#1F1B18'
        );
      }

      private drawHostelFlag() {
        const pos = toIso(NODE_COORDS.hostel_gate.gx, NODE_COORDS.hostel_gate.gy);
        this.flagGlow = this.add.circle(pos.x, pos.y, compact ? 10 : 16, 0x22c55e, 0.25);
        this.tweens.add({
          targets: this.flagGlow,
          scale: 1.45,
          alpha: 0.05,
          duration: 1200,
          repeat: -1,
        });

        const pole = this.add.graphics();
        pole.lineStyle(compact ? 2 : 3, 0x1f1b18, 1);
        pole.lineBetween(pos.x, pos.y, pos.x, pos.y - (compact ? 22 : 34));
        pole.fillStyle(0x16803c, 1);
        pole.fillTriangle(
          pos.x,
          pos.y - (compact ? 22 : 34),
          pos.x + (compact ? 14 : 20),
          pos.y - (compact ? 17 : 27),
          pos.x,
          pos.y - (compact ? 12 : 20)
        );
        pole.setDepth(18);

        if (!compact) {
          this.add
            .text(pos.x, pos.y - 44, 'HOSTEL GOAL (Hidden from AI)', {
              fontFamily: 'Outfit, sans-serif',
              fontSize: '10px',
              fontStyle: 'bold',
              color: '#FFFDF8',
              backgroundColor: '#16803C',
              padding: { x: 6, y: 2 },
            })
            .setOrigin(0.5)
            .setDepth(22);
        }
      }

      private spawnPedestrians() {
        const spots = [
          { gx: 2.0, gy: 4.8 },
          { gx: 5.5, gy: 6.1 },
          { gx: 4.4, gy: 3.3 },
        ];
        spots.forEach((s, idx) => {
          const iso = toIso(s.gx, s.gy);
          const c = this.add.container(iso.x, iso.y);
          const body = this.add.circle(0, -4, compact ? 3 : 4.5, idx % 2 === 0 ? 0xc85a32 : 0xe89829);
          const head = this.add.circle(0, -9, compact ? 2 : 3, 0x1f1b18);
          c.add([body, head]);
          c.setDepth(12);
          this.pedestrians.push({ sprite: c, baseGx: s.gx, baseGy: s.gy, phase: idx * 2 });
        });
      }

      private spawnRider() {
        const startIso = toIso(NODE_COORDS.start.gx, NODE_COORDS.start.gy);
        const container = this.add.container(startIso.x, startIso.y);
        const shadow = this.add.ellipse(0, 3, compact ? 14 : 22, compact ? 7 : 10, 0x1f1b18, 0.25);
        const scooter = this.add.rectangle(0, -4, compact ? 12 : 18, compact ? 7 : 10, 0xc85a32).setStrokeStyle(1.5, 0x1f1b18);
        const box = this.add.rectangle(-4, -9, compact ? 7 : 10, compact ? 6 : 9, 0xe89829).setStrokeStyle(1, 0x1f1b18);
        const helmet = this.add.circle(3, -11, compact ? 3.5 : 5, 0xfffdf8).setStrokeStyle(1.5, 0x1f1b18);
        container.add([shadow, scooter, box, helmet]);
        container.setDepth(25);
        this.rider = container;
      }

      private animateRiderAlongPath(nodes: string[]) {
        if (!this.rider || !this.trailGraphics) return;
        const points = nodes.map((n) => {
          const g = resolveNodeCoord(n);
          return toIso(g.gx, g.gy);
        });
        if (points.length === 0) return;

        const trailColor =
          outcome === 'success' ? 0x16803c : outcome === 'wrong_destination' ? 0xb91c1c : 0xd97706;

        this.rider.setPosition(points[0].x, points[0].y);

        let segIdx = 0;
        const stepNext = () => {
          if (!this.rider || !this.trailGraphics || segIdx >= points.length - 1) return;
          const from = points[segIdx];
          const to = points[segIdx + 1];
          this.trailGraphics.lineStyle(compact ? 3 : 4.5, trailColor, 0.9);
          this.trailGraphics.lineBetween(from.x, from.y, to.x, to.y);

          this.tweens.add({
            targets: this.rider,
            x: to.x,
            y: to.y,
            duration: 520,
            ease: 'Sine.easeInOut',
            onComplete: () => {
              segIdx += 1;
              stepNext();
            },
          });
        };
        stepNext();
      }

      update(time: number) {
        this.pedestrians.forEach((p) => {
          const offset = Math.sin(time * 0.0018 + p.phase) * 0.35;
          const iso = toIso(p.baseGx + offset, p.baseGy);
          p.sprite.setPosition(iso.x, iso.y);
        });
      }
    }

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      width,
      height,
      transparent: false,
      scene: NeighbourhoodScene,
      audio: { noAudio: true },
    });

    return () => {
      game.destroy(true);
    };
  }, [pathNodes, outcome, replayTrigger, height, compact]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: `${height}px`, borderRadius: '14px', overflow: 'hidden' }}
    />
  );
};

function outcomeMeta(outcome: ListenerOutcome) {
  switch (outcome) {
    case 'success':
      return {
        emoji: '✅',
        label: 'Arrived at Hostel',
        bg: 'var(--emerald-bg)',
        color: 'var(--emerald)',
        border: '#86efac',
      };
    case 'wrong_destination':
      return {
        emoji: '❌',
        label: 'Wrong Turn',
        bg: 'var(--crimson-bg)',
        color: 'var(--crimson)',
        border: '#fca5a5',
      };
    default:
      return {
        emoji: '⚠️',
        label: 'Needs Clarification',
        bg: 'var(--amber-bg)',
        color: 'var(--amber)',
        border: '#fcd34d',
      };
  }
}

export const Level1PhaserMap: React.FC<Level1PhaserMapProps> = ({
  simulation,
  replayTrigger,
  language,
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'full'>('split');

  const hasListeners = Boolean(simulation && simulation.listeners.length > 0);
  const showSplit = hasListeners && viewMode === 'split';

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-warm)',
        borderRadius: '20px',
        padding: '16px',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Top Map Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span
            style={{
              background: 'var(--terracotta)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
              letterSpacing: '0.03em',
            }}
          >
            LEVEL 1 • ISOMETRIC STREET
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--emerald)',
              background: 'var(--emerald-bg)',
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            <Eye size={13} />
            Hostel Flag visible to you (hidden from AI)
          </span>
        </div>

        {hasListeners && (
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              onClick={() => setViewMode('split')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-warm)',
                background: viewMode === 'split' ? 'var(--asphalt)' : 'var(--bg-cream)',
                color: viewMode === 'split' ? '#fff' : 'var(--ink-primary)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <Layers size={14} />
              Parallel Reality (3 Lanes)
            </button>
            <button
              onClick={() => setViewMode('full')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-warm)',
                background: viewMode === 'full' ? 'var(--asphalt)' : 'var(--bg-cream)',
                color: viewMode === 'full' ? '#fff' : 'var(--ink-primary)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <Maximize2 size={14} />
              Full Map
            </button>
          </div>
        )}
      </div>

      {/* Phaser Canvas Area */}
      {showSplit && simulation ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '12px',
          }}
        >
          {simulation.listeners.map((listener: ListenerInterpretation) => {
            const meta = outcomeMeta(listener.outcome);
            return (
              <div
                key={listener.id}
                style={{
                  background: 'var(--bg-cream)',
                  border: `2px solid ${meta.border}`,
                  borderRadius: '16px',
                  padding: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ink-primary)' }}>
                      {listener.name}
                    </div>
                    {listener.persona && (
                      <div style={{ fontSize: '11px', color: 'var(--ink-secondary)' }}>{listener.persona}</div>
                    )}
                  </div>
                  <span
                    style={{
                      background: meta.bg,
                      color: meta.color,
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: '999px',
                    }}
                  >
                    {meta.emoji} {meta.label}
                  </span>
                </div>

                <IsometricCanvas
                  pathNodes={listener.path_nodes}
                  outcome={listener.outcome}
                  replayTrigger={replayTrigger}
                  height={215}
                  compact
                />

                <div
                  style={{
                    background: 'var(--bg-card)',
                    borderRadius: '10px',
                    padding: '8px 10px',
                    fontSize: '12px',
                    color: 'var(--ink-primary)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '8px',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <span style={{ lineHeight: 1.4 }}>“{listener.voice_line}”</span>
                  <button
                    title="Play character voice (Sarvam Bulbul TTS)"
                    onClick={() => playCharacterTTS(listener.voice_line, language)}
                    style={{
                      flexShrink: 0,
                      border: 'none',
                      background: 'var(--saffron-soft)',
                      color: 'var(--terracotta-dark)',
                      borderRadius: '8px',
                      padding: '5px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Volume2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <IsometricCanvas
          pathNodes={simulation?.listeners[0]?.path_nodes ?? []}
          outcome={simulation?.listeners[0]?.outcome}
          replayTrigger={replayTrigger}
          height={370}
        />
      )}
    </div>
  );
};
