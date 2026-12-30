(function (global) {
  'use strict';

  const MAX_CANVAS_AREA = 15_500_000; // Safely below iOS Safari's ~16.7 MP canvas limit
  const STAMP_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const MONO_FONT = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';

  const VALID_STYLES = new Set(['bottom-gradient', 'corner-glass', 'bottom-band', 'classic-camera']);
  const VALID_POSITIONS = new Set(['bottom-right', 'bottom-left', 'bottom-center']);

  function sanitizeAscii(text) {
    return global.FotoFechaExif.stripAccents(String(text || ''))
      .replace(/[^\x20-\x7E]/g, '')
      .trim();
  }

  function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file, { imageOrientation: 'from-image' })
        .then((bitmap) => ({
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            if (typeof bitmap.close === 'function') bitmap.close();
          }
        }))
        .catch(() => decodeWithImageElement(file));
    }
    return decodeWithImageElement(file);
  }

  function decodeWithImageElement(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          cleanup: () => URL.revokeObjectURL(url)
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo abrir esta imagen. Prueba convertirla a JPEG desde Fotos.'));
      };
      img.src = url;
    });
  }

  function computeTargetSize(srcW, srcH, outputSize) {
    let w = srcW;
    let h = srcH;
    const maxEdge = outputSize === 'compact' ? 1280 : (outputSize === 'word' ? 1920 : Infinity);

    if (Number.isFinite(maxEdge) && Math.max(w, h) > maxEdge) {
      const ratio = maxEdge / Math.max(w, h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }

    if (w * h > MAX_CANVAS_AREA) {
      const areaScale = Math.sqrt(MAX_CANVAS_AREA / (w * h));
      w = Math.floor(w * areaScale);
      h = Math.floor(h * areaScale);
    }

    return { width: Math.max(1, w), height: Math.max(1, h) };
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    if (!text) return [];
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let current = '';

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length === maxLines - 1) break;
      }
    }

    if (current && lines.length < maxLines) {
      let tail = current;
      while (ctx.measureText(tail).width > maxWidth && tail.length > 3) {
        tail = `${tail.slice(0, -2)}…`;
      }
      lines.push(tail);
    }

    return lines;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function getAlignParams(position, imgW, margin) {
    if (position === 'bottom-left') {
      return { textAlign: 'left', anchorX: margin };
    }
    if (position === 'bottom-center') {
      return { textAlign: 'center', anchorX: Math.round(imgW / 2) };
    }
    return { textAlign: 'right', anchorX: imgW - margin };
  }

  function composeStampedCanvas(decoded, meta, note, settings) {
    const style = VALID_STYLES.has(settings.style) ? settings.style : 'bottom-gradient';
    const position = VALID_POSITIONS.has(settings.position) ? settings.position : 'bottom-right';
    const dateParts = global.FotoFechaExif.formatDateParts(meta.date, settings);
    const { width: imgW, height: imgH } = computeTargetSize(decoded.width, decoded.height, settings.outputSize);

    // Always keep exact photo dimensions — stamp is strictly inside the bottom of the photo
    const canvas = document.createElement('canvas');
    canvas.width = imgW;
    canvas.height = imgH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(decoded.source, 0, 0, imgW, imgH);

    const margin = Math.max(14, Math.round(Math.min(imgW, imgH) * 0.032));
    const titleFontPx = Math.max(17, Math.round(Math.min(imgW, imgH) * 0.032));
    const noteFontPx = Math.max(13, Math.round(titleFontPx * 0.76));
    const cleanNote = note && note.trim() ? note.trim() : '';
    const maxBoxW = Math.max(140, imgW - margin * 2);
    const { textAlign, anchorX } = getAlignParams(position, imgW, margin);

    if (style === 'classic-camera') {
      ctx.font = `700 ${titleFontPx}px ${MONO_FONT}`;
      const titleLines = wrapLines(ctx, dateParts.primaryLine, maxBoxW, 2);
      const titleLineH = Math.round(titleFontPx * 1.24);

      let noteLines = [];
      if (cleanNote) {
        ctx.font = `600 ${noteFontPx}px ${MONO_FONT}`;
        noteLines = wrapLines(ctx, cleanNote, maxBoxW, 2);
      }
      const noteLineH = Math.round(noteFontPx * 1.28);
      const noteGap = noteLines.length ? Math.round(noteFontPx * 0.25) : 0;
      const totalH = titleLines.length * titleLineH + noteGap + noteLines.length * noteLineH;

      let y = imgH - margin - totalH;
      ctx.textAlign = textAlign;
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, Math.round(titleFontPx * 0.14));
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = Math.max(6, Math.round(titleFontPx * 0.35));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;

      ctx.font = `700 ${titleFontPx}px ${MONO_FONT}`;
      ctx.fillStyle = '#FFB020';
      for (const line of titleLines) {
        ctx.strokeText(line, anchorX, y);
        ctx.fillText(line, anchorX, y);
        y += titleLineH;
      }

      if (noteLines.length) {
        y += noteGap;
        ctx.font = `600 ${noteFontPx}px ${MONO_FONT}`;
        ctx.fillStyle = '#FFE4A3';
        for (const line of noteLines) {
          ctx.strokeText(line, anchorX, y);
          ctx.fillText(line, anchorX, y);
          y += noteLineH;
        }
      }

      ctx.shadowColor = 'transparent';
      ctx.textAlign = 'left';
      return canvas;
    }

    if (style === 'corner-glass') {
      const innerPadX = Math.round(titleFontPx * 0.88);
      const innerPadY = Math.round(titleFontPx * 0.56);
      const maxTextW = Math.max(120, maxBoxW - innerPadX * 2);

      ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      const titleLines = wrapLines(ctx, dateParts.primaryLine, maxTextW, 2);
      let maxMeasuredW = 0;
      for (const line of titleLines) {
        maxMeasuredW = Math.max(maxMeasuredW, ctx.measureText(line).width);
      }

      let noteLines = [];
      if (cleanNote) {
        ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
        noteLines = wrapLines(ctx, cleanNote, maxTextW, 2);
        for (const line of noteLines) {
          maxMeasuredW = Math.max(maxMeasuredW, ctx.measureText(line).width);
        }
      }

      const titleLineH = Math.round(titleFontPx * 1.24);
      const noteLineH = Math.round(noteFontPx * 1.3);
      const noteGap = noteLines.length ? Math.round(noteFontPx * 0.24) : 0;
      const boxW = Math.min(maxBoxW, Math.ceil(maxMeasuredW + innerPadX * 2));
      const boxH = innerPadY * 2 + titleLines.length * titleLineH + noteGap + noteLines.length * noteLineH;

      let x = imgW - margin - boxW;
      if (position === 'bottom-left') {
        x = margin;
      } else if (position === 'bottom-center') {
        x = Math.round((imgW - boxW) / 2);
      }
      const y = imgH - margin - boxH;

      drawRoundRect(ctx, x, y, boxW, boxH, Math.max(10, Math.round(titleFontPx * 0.48)));
      ctx.fillStyle = 'rgba(15, 17, 21, 0.74)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, Math.round(titleFontPx * 0.055));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.stroke();

      ctx.textBaseline = 'top';
      ctx.textAlign = position === 'bottom-center' ? 'center' : (position === 'bottom-left' ? 'left' : 'right');
      const textX = position === 'bottom-center'
        ? x + Math.round(boxW / 2)
        : (position === 'bottom-left' ? x + innerPadX : x + boxW - innerPadX);

      let textY = y + innerPadY;
      ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      ctx.fillStyle = '#FFFFFF';
      for (const line of titleLines) {
        ctx.fillText(line, textX, textY);
        textY += titleLineH;
      }

      if (noteLines.length) {
        textY += noteGap;
        ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
        ctx.fillStyle = 'rgba(243, 244, 246, 0.9)';
        for (const line of noteLines) {
          ctx.fillText(line, textX, textY);
          textY += noteLineH;
        }
      }

      ctx.textAlign = 'left';
      return canvas;
    }

    if (style === 'bottom-band') {
      const bandPadX = Math.max(16, Math.round(imgW * 0.032));
      const bandPadY = Math.max(12, Math.round(titleFontPx * 0.56));
      const maxTextW = Math.max(140, imgW - bandPadX * 2);

      ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      const titleLines = wrapLines(ctx, dateParts.primaryLine, maxTextW, 2);

      let noteLines = [];
      if (cleanNote) {
        ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
        noteLines = wrapLines(ctx, cleanNote, maxTextW, 2);
      }

      const titleLineH = Math.round(titleFontPx * 1.24);
      const noteLineH = Math.round(noteFontPx * 1.3);
      const noteGap = noteLines.length ? Math.round(noteFontPx * 0.22) : 0;
      const bandH = bandPadY * 2 + titleLines.length * titleLineH + noteGap + noteLines.length * noteLineH;
      const bandY = imgH - bandH;

      // Drawn OVER the bottom strip inside the photo (does not extend height)
      ctx.fillStyle = 'rgba(12, 14, 18, 0.64)';
      ctx.fillRect(0, bandY, imgW, bandH);

      const bandAlign = getAlignParams(position, imgW, bandPadX);
      ctx.textAlign = bandAlign.textAlign;
      ctx.textBaseline = 'top';

      let textY = bandY + bandPadY;
      ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      ctx.fillStyle = '#FFFFFF';
      for (const line of titleLines) {
        ctx.fillText(line, bandAlign.anchorX, textY);
        textY += titleLineH;
      }

      if (noteLines.length) {
        textY += noteGap;
        ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
        ctx.fillStyle = 'rgba(243, 244, 246, 0.9)';
        for (const line of noteLines) {
          ctx.fillText(line, bandAlign.anchorX, textY);
          textY += noteLineH;
        }
      }

      ctx.textAlign = 'left';
      return canvas;
    }

    // Default: 'bottom-gradient' — clean date/time directly on bottom edge over soft dark scrim
    ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
    const titleLines = wrapLines(ctx, dateParts.primaryLine, maxBoxW, 2);
    const titleLineH = Math.round(titleFontPx * 1.24);

    let noteLines = [];
    if (cleanNote) {
      ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
      noteLines = wrapLines(ctx, cleanNote, maxBoxW, 2);
    }
    const noteLineH = Math.round(noteFontPx * 1.3);
    const noteGap = noteLines.length ? Math.round(noteFontPx * 0.22) : 0;
    const blockH = titleLines.length * titleLineH + noteGap + noteLines.length * noteLineH;

    const scrimH = Math.min(imgH, Math.max(Math.round(imgH * 0.16), blockH + margin * 2 + Math.round(titleFontPx * 1.3)));
    const gradient = ctx.createLinearGradient(0, imgH - scrimH, 0, imgH);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.68)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, imgH - scrimH, imgW, scrimH);

    let y = imgH - margin - blockH;
    ctx.textAlign = textAlign;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = Math.max(4, Math.round(titleFontPx * 0.25));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;

    ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
    ctx.fillStyle = '#FFFFFF';
    for (const line of titleLines) {
      ctx.fillText(line, anchorX, y);
      y += titleLineH;
    }

    if (noteLines.length) {
      y += noteGap;
      ctx.font = `500 ${noteFontPx}px ${STAMP_FONT}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      for (const line of noteLines) {
        ctx.fillText(line, anchorX, y);
        y += noteLineH;
      }
    }

    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'left';
    return canvas;
  }

  function injectExif(jpegDataUrl, meta, note, settings) {
    if (!settings.preserveExif || !global.piexif) {
      return { dataUrl: jpegDataUrl, exifEmbedded: false };
    }

    try {
      const dateParts = global.FotoFechaExif.formatDateParts(meta.date, settings);
      const zeroth = {};
      const exif = {};

      // Strictly date & time only — never embed camera Make/Model or GPS coordinates
      zeroth[global.piexif.ImageIFD.Software] = 'FotoFecha PWA';
      zeroth[global.piexif.ImageIFD.DateTime] = dateParts.exifDateString;

      const cleanNote = note && note.trim() ? sanitizeAscii(note) : '';
      if (cleanNote) {
        zeroth[global.piexif.ImageIFD.ImageDescription] = `${sanitizeAscii(dateParts.primaryLine)} | ${cleanNote}`;
      }

      exif[global.piexif.ExifIFD.DateTimeOriginal] = dateParts.exifDateString;
      exif[global.piexif.ExifIFD.DateTimeDigitized] = dateParts.exifDateString;

      const exifObj = { '0th': zeroth, Exif: exif };
      const exifBytes = global.piexif.dump(exifObj);
      const updatedUrl = global.piexif.insert(exifBytes, jpegDataUrl);
      return { dataUrl: updatedUrl, exifEmbedded: true };
    } catch (err) {
      console.warn('No se pudo reinyectar EXIF binario en JPEG:', err);
      return { dataUrl: jpegDataUrl, exifEmbedded: false };
    }
  }

  function dataUrlToBlob(dataUrl) {
    const split = dataUrl.split(',');
    const mimeMatch = split[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(split[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }

  async function renderStampedPhoto(item, settings, fileNameSuffix) {
    const decoded = await decodeImage(item.file);
    try {
      const canvas = composeStampedCanvas(decoded, item.meta, item.note, settings);
      const rawJpegUrl = canvas.toDataURL('image/jpeg', 0.90);
      const { dataUrl: finalUrl, exifEmbedded } = injectExif(rawJpegUrl, item.meta, item.note, settings);
      const blob = dataUrlToBlob(finalUrl);

      const dateParts = global.FotoFechaExif.formatDateParts(item.meta.date, settings);
      const suffix = fileNameSuffix ? `_${fileNameSuffix}` : '';
      const fileName = `${dateParts.fileStampSlug}${suffix}.jpg`;
      const file = new File([blob], fileName, {
        type: 'image/jpeg',
        lastModified: item.meta.date.getTime()
      });

      const previewUrl = URL.createObjectURL(blob);

      return {
        blob,
        file,
        previewUrl,
        width: canvas.width,
        height: canvas.height,
        sizeBytes: blob.size,
        exifEmbedded
      };
    } finally {
      decoded.cleanup();
    }
  }

  async function renderPngBlob(item, settings) {
    const decoded = await decodeImage(item.file);
    try {
      const canvas = composeStampedCanvas(decoded, item.meta, item.note, settings);
      return await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('No se pudo generar la imagen PNG para copiar.'));
        }, 'image/png');
      });
    } finally {
      decoded.cleanup();
    }
  }

  global.FotoFechaStamper = {
    decodeImage,
    renderStampedPhoto,
    renderPngBlob
  };
})(window);
