import { tr } from "./language";
export const avatars = {
  fox: [tr("Cáo", "Fox"), "🦊"],
  cat: [tr("Mèo", "Cat"), "🐱"],
  owl: [tr("Cú", "Owl"), "🦉"],
  hare: [tr("Thỏ", "Rabbit"), "🐰"],
  bear: [tr("Gấu", "Bear"), "🐻"],
  wolf: [tr("Sói", "Wolf"), "🐺"],
} as const;

export function isProfileImage(id: string) {
  return (
    id.startsWith("data:image/jpeg;base64,") ||
    /^(?:https:\/\/[^/]+|\/api)\/profile-images\/[a-f0-9-]{36}\.jpg$/.test(id)
  );
}

export function Avatar({ id }: { id: string }) {
  if (isProfileImage(id))
    return (
      <img
        className="avatar-photo"
        src={id}
        alt={tr("Ảnh đại diện cá nhân", "Profile photo")}
        loading="lazy"
      />
    );
  const [name, icon] = avatars[id as keyof typeof avatars] ?? avatars.fox;
  return (
    <span role="img" aria-label={name}>
      {icon}
    </span>
  );
}

export async function prepareProfilePhoto(
  file: File,
  kind: "avatar" | "background",
) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error(
      tr(
        "Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.",
        "Choose a JPG, PNG or WebP up to 5 MB.",
      ),
    );
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const background = kind === "background";
    const canvas = document.createElement("canvas");
    canvas.width = background ? 960 : 80;
    canvas.height = background ? 320 : 80;
    const scale = Math.max(canvas.width / width, canvas.height / height);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#353641";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      image,
      (canvas.width - width * scale) / 2,
      (canvas.height - height * scale) / 2,
      width * scale,
      height * scale,
    );
    for (const quality of [0.85, 0.65, 0.45, 0.25]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= (background ? 120000 : 7400)) return photo;
    }
    throw new Error();
  } catch {
    throw new Error(
      tr(
        "Không đọc được ảnh. Hãy chọn ảnh khác.",
        "Cannot read this image. Choose another.",
      ),
    );
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
