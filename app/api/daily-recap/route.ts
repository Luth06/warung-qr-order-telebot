import { NextRequest, NextResponse } from "next/server";
import { generateDailyRecap } from "@/lib/recap";
import {
  getAllowedTelegramChatIds,
  sendTelegramMessage,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

function isAuthorizedCron(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${cronSecret}`) return true;

  const querySecret = request.nextUrl.searchParams.get("secret");
  if (querySecret === cronSecret) return true;

  return false;
}

async function runDailyRecap(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const recap = await generateDailyRecap({ isScheduled: true });
    const chatIds = getAllowedTelegramChatIds();

    for (const chatId of chatIds) {
      await sendTelegramMessage(chatId, recap.text, recap.inlineKeyboard);
    }

    return NextResponse.json({
      ok: true,
      sent_to: chatIds.length,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengirim rekap harian.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return runDailyRecap(request);
}

export async function POST(request: NextRequest) {
  return runDailyRecap(request);
}
