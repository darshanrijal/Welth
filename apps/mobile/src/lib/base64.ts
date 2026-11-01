import { File as ExpoFile } from "expo-file-system";
import { Platform } from "react-native";

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function bytesToBase64(bytes: Uint8Array) {
  const parts: string[] = [];

  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;

    parts.push(
      BASE64_CHARS[b0 >> 2] +
        BASE64_CHARS[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)] +
        (hasB1
          ? BASE64_CHARS[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)]
          : "=") +
        (hasB2 ? BASE64_CHARS[b2 & 63] : "="),
    );
  }

  return parts.join("");
}

/** Reads a local file uri (native) or blob/object url (web) as base64. */
export async function uriToBase64(uri: string) {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    return bytesToBase64(new Uint8Array(buffer));
  }

  const file = new ExpoFile(uri);
  const buffer = await file.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

/** Maps a recorder output uri to one of the audio mime types the API accepts. */
export function getAudioMimeType(uri: string) {
  const extension = uri.split("?")[0]?.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "mp3":
      return "audio/mp3" as const;
    case "wav":
      return "audio/wav" as const;
    case "webm":
      return "audio/webm" as const;
    case "mp4":
    case "m4a":
      return "audio/m4a" as const;
    case "aac":
      return "audio/aac" as const;
    case "ogg":
      return "audio/ogg" as const;
    case "flac":
      return "audio/flac" as const;
    default:
      return Platform.OS === "web"
        ? ("audio/webm" as const)
        : ("audio/m4a" as const);
  }
}
