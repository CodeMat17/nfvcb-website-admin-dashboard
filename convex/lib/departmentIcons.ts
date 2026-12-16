/** Icons the public Departments page can draw, with names for the editor. */
export const DEPARTMENT_ICONS = {
  Crown: "Crown",
  Settings: "Cog",
  Clapperboard: "Clapperboard",
  ClipboardList: "Clipboard",
  Map: "Map",
  BarChart3: "Bar chart",
  Lightbulb: "Light bulb",
  Scale: "Scales",
  Briefcase: "Briefcase",
  Megaphone: "Megaphone",
} as const;

export type DepartmentIcon = keyof typeof DEPARTMENT_ICONS;
