import { createClerkClient, verifyToken } from "@clerk/nextjs/server";

/**
 * İsteği yapanın kimliği. Yalnızca Authorization başlığına bakılır, çereze
 * bakılmaz: başka bir site kullanıcı adına işlem yaptıramaz.
 */
export async function userOf(request: Request): Promise<string | null> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  try {
    const claims = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY, jwtKey: process.env.CLERK_JWT_KEY });
    // Girişi yarım kalmış oturum (ör. ikinci adım bekliyor) giriş sayılmaz.
    return claims.sts === "pending" ? null : claims.sub;
  } catch (error) {
    // Anahtarlar alınamadıysa sorun kullanıcıda değildir; çıkış yapmış sayılmaz.
    if (!/^(token-|jwk-kid)/.test(String((error as { reason?: string }).reason))) throw error;
    return null;
  }
}

/** Giriş hizmetindeki kullanıcıyı, adı ve e-postasıyla siler. */
export async function closeUser(userId: string) {
  try {
    await createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }).users.deleteUser(userId);
  } catch (error) {
    // Önceki denemede silinmişse iş tamamdır.
    if ((error as { status?: number }).status !== 404) throw error;
  }
}
