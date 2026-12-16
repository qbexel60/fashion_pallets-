export type PreOrderedimages = {
  name: string;
  url: string;
};

export type RealImages = {
  name: string;
  url: string;
};

export type Reviews = {
  name: string;
  url: string;
};

export type SectionImage = {
  name: string;
  url: string;
};

export const sectionImages: {
  preOrdered: PreOrderedimages[];
  real: RealImages[];
  reviews: Reviews[];
} = {
  // Gallery images will be added here once they are uploaded to Cloudflare R2
  preOrdered: [],
  real: [],
  reviews: [],
};
