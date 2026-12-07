// Profile editor validation and error wording (same Arabic copy as the profile page).
export const PROFILE_LIMITS = { displayName: 80, bio: 1000, imageBytes: 5 * 1024 * 1024 } as const;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Returns an error message, or null when the profile fields are valid. */
export function validateProfileFields(input: { displayName: string; bio: string }): string | null {
  const name = input.displayName.trim();
  if (!name) return "الاسم مطلوب.";
  if (name.length > PROFILE_LIMITS.displayName) return `الاسم طويل جداً (الحد الأقصى ${PROFILE_LIMITS.displayName} حرفاً).`;
  if (input.bio.trim().length > PROFILE_LIMITS.bio) return `النبذة طويلة جداً (الحد الأقصى ${PROFILE_LIMITS.bio} حرف).`;
  return null;
}

/** Returns an error message, or null when the file can be sent. */
export function validateProfileImage(file: { size: number; type: string }): string | null {
  if (file.type && !IMAGE_TYPES.includes(file.type.toLowerCase().replace("image/jpg", "image/jpeg"))) return "نوع الصورة غير مدعوم. استعمل JPEG أو PNG أو WebP.";
  if (file.size <= 0) return "الملف فارغ.";
  if (file.size > PROFILE_LIMITS.imageBytes) return "الصورة كبيرة جداً. الحد الأقصى 5 ميغابايت.";
  return null;
}

/** Turns a server error (code or status) into a clear message for the user. */
export function profileErrorMessage(error: unknown): string {
  const e = error as { code?: string; status?: number; message?: string } | undefined;
  switch (e?.code) {
    case "invalid_profile_field": return "تحقق من الاسم والنبذة ثم أعد المحاولة.";
    case "invalid_profile_choice": return "اختر مدينة واهتمامات وخصوصية من القوائم المتاحة.";
    case "image_too_large": return "الصورة كبيرة جداً. الحد الأقصى 5 ميغابايت.";
    case "image_type_invalid": return "نوع الصورة غير مدعوم. استعمل JPEG أو PNG أو WebP.";
    case "image_undecodable": return "تعذّر قراءة الصورة أو أنها كبيرة جداً. جرّب صورة أخرى.";
    case "image_upload_invalid": return "ارفع صورة واحدة فقط.";
    case "storage_unavailable": return "تخزين الصور غير متاح حالياً. حاول لاحقاً.";
  }
  if (e?.status === 401) return "انتهت الجلسة. سجّل الدخول من جديد.";
  if (e?.status === 429) return "محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.";
  if (e?.status === 403) return "هذا الإجراء غير مسموح لحسابك.";
  return "حدث خطأ غير متوقع. أعد المحاولة.";
}
