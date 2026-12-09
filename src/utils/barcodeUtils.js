"use client";
import { toast } from "react-toastify";
import bwipjs from "bwip-js";

const BARCODE_TYPES = {
  CODE_128: "code128",
  CODE_128A: "code128",
  CODE_128B: "code128",
  CODE_128C: "code128",
  CODE_39: "code39",
  QR_CODE: "qrcode",
  PDF417: "pdf417",
};

const getCode128Text = (value, type) => {
  const text = String(value ?? "");
  const formatRawValue = (value) => `^${String(value ?? "")?.padStart(3, "0")}`;

  try {
    if (type === "CODE_128A") {
      const values = [103];
      for (const char of text) {
        const code = char?.charCodeAt?.(0);
        if (code == null) {
          continue;
        }
        if (code < 32) {
          values?.push?.(code + 64);
        } else if (code <= 95) {
          values?.push?.(code - 32);
        } else {
          toast.error(`Invalid character "${char}" for CODE_128A.`);
          console.error(`Invalid character "${char}" for CODE_128A.`);
          return null;
        }
      }
      return values?.map?.(formatRawValue)?.join?.("") ?? "";
    }

    if (type === "CODE_128B") {
      const values = [104];
      for (const char of text) {
        const code = char?.charCodeAt?.(0);
        if (code == null) {
          continue;
        }
        if (code < 32 || code > 127) {
          toast.error(`Invalid character "${char}" for CODE_128B.`);
          console.error(`Invalid character "${char}" for CODE_128B.`);
          return null;
        }
        values?.push?.(code - 32);
      }
      return values?.map?.(formatRawValue)?.join?.("") ?? "";
    }

    if (type === "CODE_128C") {
      if (!text) {
        toast.error("CODE_128C requires a numeric value.");
        console.error("CODE_128C requires a numeric value.");
        return null;
      }
      if (!/^\d+$/.test(text)) {
        toast.error("CODE_128C supports numeric values only.");
        console.error("CODE_128C supports numeric values only.");
        return null;
      }
      if (text.length % 2 !== 0) {
        toast.error("CODE_128C requires an even number of digits.");
        console.error("CODE_128C requires an even number of digits.");
        return null;
      }
      const values = [105];
      for (let i = 0; i < text.length; i += 2) {
        const pair = text?.substring?.(i, i + 2);
        if (pair == null) {
          continue;
        }
        values?.push?.(Number(pair));
      }
      return values?.map?.(formatRawValue)?.join?.("") ?? "";
    }

    return text;
  } catch (error) {
    console.error("Code 128 text generation error:", error);
    toast.error(error?.message || "Error while preparing Code 128 data.");
    return null;
  }
};

const is1DBarcode = (type) => {
  return [
    "CODE_128",
    "CODE_128A",
    "CODE_128B",
    "CODE_128C",
    "CODE_39",
  ]?.includes(type);
};

const is2DBarcode = (type) => {
  return ["QR_CODE", "PDF417"]?.includes(type);
};

export const generateBarcodeCanvas = ({
  value,
  type = "CODE_128",
  style = {},
} = {}) => {
  try {
    if (value == null) {
      toast.error("Barcode value is required.");
      console.error("Barcode value is required.");
      return null;
    }

    const bcid = BARCODE_TYPES?.[type];
    if (!bcid) {
      toast.error(`Unsupported barcode type: ${type}`);
      console.error(`Unsupported barcode type: ${type}`);
      return null;
    }

    const canvas = document?.createElement?.("canvas");
    if (!canvas) {
      return null;
    }

    const isCode128Subset =
      type === "CODE_128A" || type === "CODE_128B" || type === "CODE_128C";

    const barcodeText = isCode128Subset
      ? getCode128Text(value, type)
      : String(value ?? "");

    if (barcodeText == null) {
      return null;
    }

    const bwipOptions = {
      bcid,
      text: barcodeText,
      scale: style?.scale ?? (is1DBarcode(type) ? 8 : 3),
      includetext: style?.includeText ?? false,
    };

    if (isCode128Subset) {
      bwipOptions.raw = true;
    }

    if (is1DBarcode(type) || type === "PDF417") {
      bwipOptions.height = style?.height ?? 12;
    } else {
      bwipOptions.width = style?.width ?? 5;
      bwipOptions.height = style?.height ?? 5;
    }

    bwipjs?.toCanvas?.(canvas, bwipOptions);
    return canvas?.toDataURL?.("image/png") ?? null;
  } catch (error) {
    console.error("Barcode generation error:", error);
    toast.error(error?.message || "Error while encoding the barcode.");
    return null;
  }
};
