"use client";

import {
  Sparkles, Zap, Flame, Star, Diamond, Hexagon, Circle,
  Shield, Crown, Leaf, Mountain, Waves, Bolt, Atom,
  Rocket, Heart, Sun, Moon, Compass, Feather, Globe,
  Box, Layers, Target, Droplet, Infinity, Triangle,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
  star: Star,
  diamond: Diamond,
  hexagon: Hexagon,
  circle: Circle,
  shield: Shield,
  crown: Crown,
  leaf: Leaf,
  mountain: Mountain,
  wave: Waves,
  bolt: Bolt,
  atom: Atom,
  rocket: Rocket,
  heart: Heart,
  sun: Sun,
  moon: Moon,
  compass: Compass,
  feather: Feather,
  globe: Globe,
  cube: Box,
  layers: Layers,
  target: Target,
  droplet: Droplet,
  infinity: Infinity,
  triangle: Triangle,
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP);

export function LogoIcon({
  name,
  size = 32,
  color = "currentColor",
  className,
}: {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] || Sparkles;
  return <Icon className={className} style={{ width: size, height: size, color }} />;
}
