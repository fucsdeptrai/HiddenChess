import type { RatingMode } from "@hidden-chess/match";
import type { Profile } from "./Account";
import { tr } from "./language";

export const ratingNames: Record<RatingMode, string> = {
  bullet: tr("Siêu chớp", "Bullet"),
  blitz: tr("Chớp", "Blitz"),
  rapid: tr("Nhanh", "Rapid"),
};

export function profileRating(profile: Profile, mode: RatingMode) {
  if (mode === "bullet")
    return { score: profile.bullet_rating, peak: profile.bullet_peak_rating };
  if (mode === "rapid")
    return { score: profile.rapid_rating, peak: profile.rapid_peak_rating };
  return { score: profile.rating, peak: profile.peak_rating };
}
