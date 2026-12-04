import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest, isSessionActiveForApp } from "@/lib/auth";
import { resolveSafeUploadPath } from "@/lib/uploads";

interface RouteContext {
  params: Promise<{ filename: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    if (!isSessionActiveForApp(session)) {
      return NextResponse.json(
        { error: "حساب کاربری شما هنوز تأیید نشده است." },
        { status: 403 }
      );
    }

    const { filename } = await context.params;
    const resolved = resolveSafeUploadPath(filename);
    if (!resolved) {
      return NextResponse.json(
        { error: "فایل درخواست‌شده معتبر نیست." },
        { status: 400 }
      );
    }

    const stat = await fsp.stat(resolved.absolutePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return NextResponse.json(
        { error: "فایل مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    const fileSize = stat.size;
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }

      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Number(match[2]) : fileSize - 1;

      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start > end ||
        start >= fileSize ||
        end >= fileSize
      ) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const stream = fs.createReadStream(resolved.absolutePath, { start, end });
      const webStream = Readable.toWeb(stream) as ReadableStream<Uint8Array>;

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          "Content-Type": resolved.contentType,
          "Content-Length": String(chunkSize),
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    const stream = fs.createReadStream(resolved.absolutePath);
    const webStream = Readable.toWeb(stream) as ReadableStream<Uint8Array>;

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        "Content-Type": resolved.contentType,
        "Content-Length": String(fileSize),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Serve upload error:", error);
    return NextResponse.json(
      { error: "خطای سرور در دریافت فایل رخ داد." },
      { status: 500 }
    );
  }
}
