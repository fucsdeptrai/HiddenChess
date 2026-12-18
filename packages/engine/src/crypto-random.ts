import type { RandomInt } from "./index";

const uint32Range = 2 ** 32;

export function cryptoRandomInt(
  source: Pick<Crypto, "getRandomValues">,
): RandomInt {
  const buffer = new Uint32Array(1);
  return (exclusiveMax) => {
    if (
      !Number.isInteger(exclusiveMax) ||
      exclusiveMax < 1 ||
      exclusiveMax > uint32Range
    ) {
      throw new RangeError("Giới hạn ngẫu nhiên không hợp lệ.");
    }
    const cutoff = uint32Range - (uint32Range % exclusiveMax);
    do {
      source.getRandomValues(buffer);
    } while (buffer[0] >= cutoff);
    return buffer[0] % exclusiveMax;
  };
}
