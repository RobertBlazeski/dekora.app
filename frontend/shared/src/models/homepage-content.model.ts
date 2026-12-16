export interface FeaturedProduct {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  primaryImageUrl: string | null;
  lowestPrice: number;
}

export interface HomepageContent {
  bannerTitle: string;
  bannerTitleEn: string | null;
  bannerTitleSq: string | null;
  bannerSubtitle: string;
  bannerSubtitleEn: string | null;
  bannerSubtitleSq: string | null;
  bannerImageUrl: string | null;
  bannerCtaLabel: string | null;
  bannerCtaLabelEn: string | null;
  bannerCtaLabelSq: string | null;
  bannerCtaLink: string | null;
  promoBannerEnabled: boolean;
  promoBannerText: string | null;
  promoBannerTextEn: string | null;
  promoBannerTextSq: string | null;
  promoBannerLink: string | null;
  promoBannerEndsAt: string | null;
  // Always populated when promoBannerEnabled — either the owner's own end time, or the current
  // tick of the rolling 1-day default cycle. This is what the storefront should count down to.
  effectivePromoBannerEndsAt: string;
  featuredProduct: FeaturedProduct | null;
  campaignEnabled: boolean;
  campaignEyebrow: string | null;
  campaignEyebrowEn: string | null;
  campaignEyebrowSq: string | null;
  campaignTitle: string | null;
  campaignTitleEn: string | null;
  campaignTitleSq: string | null;
  campaignText: string | null;
  campaignTextEn: string | null;
  campaignTextSq: string | null;
  campaignCtaLabel: string | null;
  campaignCtaLabelEn: string | null;
  campaignCtaLabelSq: string | null;
  campaignLink: string | null;
  campaignStartsAt: string | null;
  campaignEndsAt: string | null;
  campaignColor: string;
}

export interface UpdateHomepageContentRequest {
  bannerTitle: string;
  bannerTitleEn: string | null;
  bannerTitleSq: string | null;
  bannerSubtitle: string;
  bannerSubtitleEn: string | null;
  bannerSubtitleSq: string | null;
  bannerImageUrl: string | null;
  bannerCtaLabel: string | null;
  bannerCtaLabelEn: string | null;
  bannerCtaLabelSq: string | null;
  bannerCtaLink: string | null;
  promoBannerEnabled: boolean;
  promoBannerText: string | null;
  promoBannerTextEn: string | null;
  promoBannerTextSq: string | null;
  promoBannerLink: string | null;
  promoBannerEndsAt: string | null;
  featuredProductId: string | null;
  campaignEnabled: boolean;
  campaignEyebrow: string | null;
  campaignEyebrowEn: string | null;
  campaignEyebrowSq: string | null;
  campaignTitle: string | null;
  campaignTitleEn: string | null;
  campaignTitleSq: string | null;
  campaignText: string | null;
  campaignTextEn: string | null;
  campaignTextSq: string | null;
  campaignCtaLabel: string | null;
  campaignCtaLabelEn: string | null;
  campaignCtaLabelSq: string | null;
  campaignLink: string | null;
  campaignStartsAt: string | null;
  campaignEndsAt: string | null;
  campaignColor: string;
}

/** Ready-made colours for the home page countdown section; text colours always stay readable. */
export interface CampaignPalette {
  key: string;
  label: string;
  bg: string;
  ink: string;
  soft: string;
  copy: string;
  box: string;
  btnBg: string;
  btnInk: string;
}

export const CAMPAIGN_PALETTES: CampaignPalette[] = [
  { key: 'burgundy', label: 'Burgundy', bg: '#8E1330', ink: '#F7F1EA', soft: '#F0C9BF', copy: '#F3DCD5', box: 'rgba(247,241,234,0.12)', btnBg: '#F7F1EA', btnInk: '#8E1330' },
  { key: 'rose', label: 'Rose', bg: '#B8385E', ink: '#FFF7F4', soft: '#FFD6E0', copy: '#FBE3EA', box: 'rgba(255,247,244,0.14)', btnBg: '#FFF7F4', btnInk: '#8E1330' },
  { key: 'blush', label: 'Blush', bg: '#F5DCD7', ink: '#4A1020', soft: '#8E1330', copy: '#6B3A43', box: 'rgba(142,19,48,0.08)', btnBg: '#8E1330', btnInk: '#FFFFFF' },
  { key: 'sage', label: 'Sage', bg: '#DCE5D2', ink: '#26331F', soft: '#55684A', copy: '#414E3A', box: 'rgba(38,51,31,0.08)', btnBg: '#8E1330', btnInk: '#FFFFFF' },
  { key: 'lavender', label: 'Lavender', bg: '#E5DEF0', ink: '#33284A', soft: '#66578A', copy: '#4C4163', box: 'rgba(51,40,74,0.08)', btnBg: '#8E1330', btnInk: '#FFFFFF' },
  { key: 'sand', label: 'Sand', bg: '#F2E3C6', ink: '#42300F', soft: '#86621E', copy: '#5A4828', box: 'rgba(66,48,15,0.08)', btnBg: '#8E1330', btnInk: '#FFFFFF' },
  { key: 'forest', label: 'Forest', bg: '#1F4A39', ink: '#F7F1EA', soft: '#C9E0D2', copy: '#DCEBE1', box: 'rgba(247,241,234,0.12)', btnBg: '#F7F1EA', btnInk: '#1F4A39' },
  { key: 'navy', label: 'Night', bg: '#1F2A44', ink: '#F7F1EA', soft: '#C9D3EA', copy: '#DDE3F0', box: 'rgba(247,241,234,0.12)', btnBg: '#F7F1EA', btnInk: '#1F2A44' },
];

export function campaignPalette(key: string | null | undefined): CampaignPalette {
  return CAMPAIGN_PALETTES.find((p) => p.key === key) ?? CAMPAIGN_PALETTES[0];
}

/** CSS custom properties for a palette, to bind with [style]. */
export function campaignStyle(key: string | null | undefined): Record<string, string> {
  const p = campaignPalette(key);
  return {
    '--cp-bg': p.bg, '--cp-ink': p.ink, '--cp-soft': p.soft, '--cp-copy': p.copy,
    '--cp-box': p.box, '--cp-btn-bg': p.btnBg, '--cp-btn-ink': p.btnInk,
  };
}
