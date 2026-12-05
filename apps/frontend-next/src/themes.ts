// Generated from design-tokens.json. Do not edit.
export const themes = {
  "classic": {
    "label": "Classic Navy & Gold",
    "nav": "#061A3A",
    "primary": "#0B2B64",
    "accent": "#D39B16",
    "soft": "#F7EBCB",
    "workspace": "#F6F8FC"
  },
  "emerald": {
    "label": "Emerald Executive",
    "nav": "#0C2035",
    "primary": "#00875A",
    "accent": "#00875A",
    "soft": "#DDF3E9",
    "workspace": "#F4F7F6"
  },
  "midnight": {
    "label": "Midnight Gold",
    "nav": "#202124",
    "primary": "#A37A29",
    "accent": "#A37A29",
    "soft": "#F2E7CB",
    "workspace": "#F8F6F0"
  },
  "teal": {
    "label": "Slate & Teal",
    "nav": "#293C49",
    "primary": "#0D9488",
    "accent": "#0D9488",
    "soft": "#CCFBF1",
    "workspace": "#F2F7F7"
  },
  "purple": {
    "label": "Royal Purple",
    "nav": "#261C40",
    "primary": "#7C3AED",
    "accent": "#7C3AED",
    "soft": "#EDE9FE",
    "workspace": "#F7F4FC"
  },
  "graphite": {
    "label": "Graphite",
    "nav": "#25282D",
    "primary": "#526071",
    "accent": "#526071",
    "soft": "#E2E8F0",
    "workspace": "#F5F6F8"
  }
} as const;
export type Theme=keyof typeof themes;
export function resolveTheme(value:unknown):Theme{return typeof value==="string"&&Object.hasOwn(themes,value)?value as Theme:"classic";}
