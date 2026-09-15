import { createSlice } from "@reduxjs/toolkit";

const STORAGE_KEY = "zeescents_site_settings";

export const defaultSiteSettings = {
  hero: {
    badge: "New · Signature scents 2026",
    heading: "A scent that stays with you",
    subtext: "Discover fine fragrances layered with memorable notes and made for the moments that matter most.",
    image: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=2200&q=90",
    imagePosition: "center center",
    textAlign: "left",
    overlay: 52,
    primaryLabel: "Explore Fragrances",
    primaryLink: "/shops",
    secondaryLabel: "Our Story",
    secondaryLink: "/about",
    isVisible: true,
  },
  sections: [
    { id: "new-arrivals", label: "New Arrivals", isVisible: true },
    { id: "brand-film", label: "Brand Film", isVisible: true },
    { id: "best-sellers", label: "Best Sellers", isVisible: true },
    { id: "collections", label: "Fragrance Collections", isVisible: true },
    { id: "reviews", label: "Customer Reviews", isVisible: true },
    { id: "fragrance-guide", label: "Fragrance Guide", isVisible: true },
    { id: "journal", label: "ZeeScents Journal", isVisible: true },
  ],
};

const loadSettings = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? { ...defaultSiteSettings, ...saved } : defaultSiteSettings;
  } catch {
    return defaultSiteSettings;
  }
};

const saveSettings = (settings) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable in private browsing mode.
  }
};

const siteSlice = createSlice({
  name: "site",
  initialState: loadSettings(),
  reducers: {
    updateHero: (state, action) => {
      state.hero = { ...state.hero, ...action.payload };
      saveSettings(state);
    },
    updateSection: (state, action) => {
      const { id, changes } = action.payload;
      const section = state.sections.find((item) => item.id === id);
      if (section) Object.assign(section, changes);
      saveSettings(state);
    },
    moveSection: (state, action) => {
      const { id, direction } = action.payload;
      const index = state.sections.findIndex((item) => item.id === id);
      const nextIndex = index + direction;
      if (index >= 0 && nextIndex >= 0 && nextIndex < state.sections.length) {
        [state.sections[index], state.sections[nextIndex]] = [state.sections[nextIndex], state.sections[index]];
      }
      saveSettings(state);
    },
    resetSiteSettings: () => {
      saveSettings(defaultSiteSettings);
      return defaultSiteSettings;
    },
  },
});

export const { updateHero, updateSection, moveSection, resetSiteSettings } = siteSlice.actions;
export default siteSlice.reducer;
