import { handle } from "@/lib/server/api";
import { closeUser, userOf } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

async function serve(request: Request, context: { params: Promise<{ yol: string[] }> }) {
  try {
    const [userId, { yol }] = await Promise.all([userOf(request), context.params]);
    return await handle(request, yol, { query, userId, closeUser });
  } catch (error) {
    // Veritabanı hatasının ayrıntısında kullanıcının verisi geçebilir; yalnızca türü yazılır.
    const { name, message, code } = error as Error & { code?: string };
    console.error("api", name, code ?? "", message);
    return Response.json({ error: "Sunucuda bir sorun oldu. Biraz sonra yeniden denenecek." }, { status: 500 });
  }
}

export { serve as GET, serve as POST, serve as PUT, serve as DELETE };
