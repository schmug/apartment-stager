// Furniture library — real-world dimensions in feet (W = width, D = depth).
// Edit this file to add or remove preset pieces.
export const LIBRARY = [
  // Living room
  { cat: "Living",  name: "Sofa (3-seat)",  w: 7,    d: 3,    color: "#5b8def" },
  { cat: "Living",  name: "Loveseat",       w: 5,    d: 3,    color: "#5b8def" },
  { cat: "Living",  name: "Sectional L",    w: 9,    d: 6,    color: "#5b8def" },
  { cat: "Living",  name: "Armchair",       w: 3,    d: 3,    color: "#7aa5f0" },
  { cat: "Living",  name: "Recliner",       w: 3.2,  d: 3.5,  color: "#7aa5f0" },
  { cat: "Living",  name: "Coffee table",   w: 4,    d: 2,    color: "#8a6a4a" },
  { cat: "Living",  name: "Side table",     w: 1.5,  d: 1.5,  color: "#8a6a4a" },
  { cat: "Living",  name: "TV stand",       w: 5,    d: 1.5,  color: "#444c60" },
  { cat: "Living",  name: "Bookshelf",      w: 3,    d: 1,    color: "#8a6a4a" },
  { cat: "Living",  name: "Floor lamp",     w: 1,    d: 1,    color: "#d7c378" },
  { cat: "Living",  name: "Rug 5×8",        w: 8,    d: 5,    color: "#3a4055" },
  { cat: "Living",  name: "Rug 8×10",       w: 10,   d: 8,    color: "#3a4055" },
  { cat: "Living",  name: "Rug 9×12",       w: 12,   d: 9,    color: "#3a4055" },

  // Bedroom
  { cat: "Bedroom", name: "King bed",       w: 6.33, d: 6.67, color: "#7be0c7" },
  { cat: "Bedroom", name: "Queen bed",      w: 5,    d: 6.67, color: "#7be0c7" },
  { cat: "Bedroom", name: "Full bed",       w: 4.5,  d: 6.25, color: "#7be0c7" },
  { cat: "Bedroom", name: "Twin bed",       w: 3.25, d: 6.25, color: "#7be0c7" },
  { cat: "Bedroom", name: "Nightstand",     w: 1.67, d: 1.5,  color: "#a7f0dc" },
  { cat: "Bedroom", name: "Dresser",        w: 5,    d: 1.67, color: "#a7f0dc" },
  { cat: "Bedroom", name: "Wardrobe",       w: 4,    d: 2,    color: "#a7f0dc" },
  { cat: "Bedroom", name: "Vanity",         w: 3.5,  d: 1.5,  color: "#a7f0dc" },

  // Office
  { cat: "Office",  name: "Desk",           w: 5,    d: 2,    color: "#f5a05a" },
  { cat: "Office",  name: "L-desk",         w: 5,    d: 5,    color: "#f5a05a" },
  { cat: "Office",  name: "Office chair",   w: 2,    d: 2,    color: "#f7c189" },
  { cat: "Office",  name: "Filing cabinet", w: 1.5,  d: 1.5,  color: "#f7c189" },

  // Dining / Kitchen
  { cat: "Dining",  name: "Dining table 4", w: 4,    d: 3,    color: "#c47ad6" },
  { cat: "Dining",  name: "Dining table 6", w: 6,    d: 3,    color: "#c47ad6" },
  { cat: "Dining",  name: "Dining chair",   w: 1.5,  d: 1.5,  color: "#dba8e6" },
  { cat: "Dining",  name: "Bar stool",      w: 1.5,  d: 1.5,  color: "#dba8e6" },
  { cat: "Dining",  name: "Bar cart",       w: 2.5,  d: 1.5,  color: "#dba8e6" },

  // Other
  { cat: "Other",   name: "Plant",          w: 2,    d: 2,    color: "#5fd28a" },
  { cat: "Other",   name: "Storage cube",   w: 1.5,  d: 1.5,  color: "#999"    },
];

export const COLOR_PALETTE = [
  "#5b8def", "#7be0c7", "#f5a05a", "#c47ad6",
  "#5fd28a", "#ef5b6e", "#d7c378", "#8a6a4a",
  "#444c60", "#888",
];
