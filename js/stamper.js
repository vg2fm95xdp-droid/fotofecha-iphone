(function (global) {
  'use strict';

  const MAX_CANVAS_AREA = 15_500_000; // Safely below iOS Safari's ~16.7 MP canvas limit
  const STAMP_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const MONO_FONT = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';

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

  function buildDetailLine(meta, note, settings) {
    const parts = [];
    if (note && note.trim()) parts.push(note.trim());
    if (settings.showCamera && meta.camera) parts.push(meta.camera);
    if (settings.showGps && meta.gps && meta.gps.formatted) parts.push(`GPS ${meta.gps.formatted}`);
    return parts.join('  ·  ');
  }

  function composeStampedCanvas(decoded, meta, note, settings) {
    const style = settings.style || 'footer-light';
    const position = settings.position || 'bottom-right';
    const dateParts = global.FotoFechaExif.formatDateParts(meta.date, settings);
    const { width: imgW, height: imgH } = computeTargetSize(decoded.width, decoded.height, settings.outputSize);

    const isFooter = style === 'footer-light' || style === 'footer-dark';
    const baseUnit = Math.max(12, Math.round(Math.min(imgW, imgH) * 0.028));
    const padX = Math.round(imgW * 0.032);
    const padY = Math.round(Math.max(14, baseUnit * 0.72));

    const detailText = buildDetailLine(meta, note, settings);

    // Measure text before allocating final canvas height for footer styles
    const probeCanvas = document.createElement('canvas');
    const pCtx = probeCanvas.getContext('2d');

    if (isFooter) {
      const dark = style === 'footer-dark';
      const titleFontPx = Math.max(18, Math.round(Math.min(imgW * 0.033, Math.max(imgW, imgH) * 0.026)));
      const subFontPx = Math.max(13, Math.round(titleFontPx * 0.72));
      const badgeFontPx = Math.max(12, Math.round(titleFontPx * 0.6));
      const maxTextW = Math.max(140, imgW - padX * 2);

      pCtx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      const titleLines = wrapLines(pCtx, dateParts.primaryLine, maxTextW, 2);

      let detailLines = [];
      if (detailText) {
        pCtx.font = `500 ${subFontPx}px ${STAMP_FONT}`;
        detailLines = wrapLines(pCtx, detailText, maxTextW, 2);
      }

      const titleLineH = Math.round(titleFontPx * 1.24);
      const subLineH = Math.round(subFontPx * 1.32);
      const badgeBlockH = Math.round(badgeFontPx * 1.5);
      const accentBarH = Math.max(4, Math.round(imgW * 0.0038));

      const footerH = accentBarH
        + padY
        + badgeBlockH
        + Math.round(titleFontPx * 0.28)
        + titleLines.length * titleLineH
        + (detailLines.length ? Math.round(subFontPx * 0.35) + detailLines.length * subLineH : 0)
        + padY;

      // Ensure total canvas stays safe for iOS
      const finalH = imgH + footerH;
      const canvas = document.createElement('canvas');
      canvas.width = imgW;
      canvas.height = finalH;
      const ctx = canvas.getContext('2d');

      ctx.drawImage(decoded.source, 0, 0, imgW, imgH);

      // Footer background
      ctx.fillStyle = dark ? '#111318' : '#FFFFFF';
      ctx.fillRect(0, imgH, imgW, footerH);

      // Refined amber top accent bar
      ctx.fillStyle = dark ? '#F59E0B' : '#D97706';
      ctx.fillRect(0, imgH, imgW, accentBarH);

      let cursorY = imgH + accentBarH + padY;

      // Source & FotoFecha label row
      ctx.textBaseline = 'top';
      ctx.font = `700 ${badgeFontPx}px ${STAMP_FONT}`;
      const tagLabel = meta.source === 'exif'
        ? 'FECHA EXIF VERIFICADA'
        : meta.source === 'manual'
          ? 'FECHA AJUSTADA'
          : meta.source === 'camera'
            ? 'CAPTURA EN VIVO'
            : 'FECHA DEL ARCHIVO';
      ctx.fillStyle = meta.source === 'exif'
        ? (dark ? '#4ADE80' : '#15803D')
        : meta.source === 'manual'
          ? (dark ? '#60A5FA' : '#0F52BA')
          : (dark ? '#FBBF24' : '#B45309');
      ctx.fillText(tagLabel, padX, cursorY);

      ctx.textAlign = 'right';
      ctx.fillStyle = dark ? '#9CA3AF' : '#6B7280';
      ctx.font = `600 ${badgeFontPx}px ${STAMP_FONT}`;
      ctx.fillText('FotoFecha', imgW - padX, cursorY);
      ctx.textAlign = 'left';

      cursorY += badgeBlockH + Math.round(titleFontPx * 0.2);

      // Primary Day / Date / Time
      ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
      ctx.fillStyle = dark ? '#F9FAFB' : '#14171A';
      for (const line of titleLines) {
        ctx.fillText(line, padX, cursorY);
        cursorY += titleLineH;
      }

      // Optional detail line (Note / Camera / GPS)
      if (detailLines.length) {
        cursorY += Math.round(subFontPx * 0.26);
        ctx.font = `500 ${subFontPx}px ${STAMP_FONT}`;
        ctx.fillStyle = dark ? '#C4CBD6' : '#4B5563';
        for (const line of detailLines) {
          ctx.fillText(line, padX, cursorY);
          cursorY += subLineH;
        }
      }

      return canvas;
    }

    // Overlay styles (corner-glass or classic-camera)
    const canvas = document.createElement('canvas');
    canvas.width = imgW;
    canvas.height = imgH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(decoded.source, 0, 0, imgW, imgH);

    const margin = Math.max(14, Math.round(Math.min(imgW, imgH) * 0.032));
    const titleFontPx = Math.max(16, Math.round(Math.min(imgW, imgH) * 0.032));
    const subFontPx = Math.max(12, Math.round(titleFontPx * 0.72));
    const maxBoxW = Math.max(160, imgW - margin * 2);

    if (style === 'classic-camera') {
      ctx.font = `700 ${titleFontPx}px ${MONO_FONT}`;
      const mainText = dateParts.primaryLine;
      const lines = wrapLines(ctx, mainText, maxBoxW, 2);
      const lineH = Math.round(titleFontPx * 1.24);
      const subLines = detailText
        ? (() => {
            ctx.font = `600 ${subFontPx}px ${MONO_FONT}`;
            return wrapLines(ctx, detailText, maxBoxW, 2);
          })()
        : [];
      const subLineH = Math.round(subFontPx * 1.26);
      const totalH = lines.length * lineH + subLines.length * subLineH;

      const alignRight = position.includes('right');
      const alignBottom = position.includes('bottom');
      const x = alignRight ? imgW - margin : margin;
      let y = alignBottom ? imgH - margin - totalH : margin;

      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = Math.max(6, Math.round(titleFontPx * 0.35));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;

      ctx.font = `700 ${titleFontPx}px ${MONO_FONT}`;
      ctx.fillStyle = '#FFB020';
      for (const line of lines) {
        ctx.fillText(line, x, y);
        y += lineH;
      }

      if (subLines.length) {
        ctx.font = `600 ${subFontPx}px ${MONO_FONT}`;
        ctx.fillStyle = '#FFE4A3';
        for (const line of subLines) {
          ctx.fillText(line, x, y);
          y += subLineH;
        }
      }

      ctx.shadowColor = 'transparent';
      ctx.textAlign = 'left';
      return canvas;
    }

    // corner-glass style
    const innerPadX = Math.round(titleFontPx * 0.85);
    const innerPadY = Math.round(titleFontPx * 0.58);
    const maxTextW = Math.max(120, maxBoxW - innerPadX * 2);

    ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
    const titleLines = wrapLines(ctx, dateParts.primaryLine, maxTextW, 2);
    let maxMeasuredW = 0;
    for (const line of titleLines) {
      maxMeasuredW = Math.max(maxMeasuredW, ctx.measureText(line).width);
    }

    let detailLines = [];
    if (detailText) {
      ctx.font = `500 ${subFontPx}px ${STAMP_FONT}`;
      detailLines = wrapLines(ctx, detailText, maxTextW, 2);
      for (const line of detailLines) {
        maxMeasuredW = Math.max(maxMeasuredW, ctx.measureText(line).width);
      }
    }

    const titleLineH = Math.round(titleFontPx * 1.24);
    const subLineH = Math.round(subFontPx * 1.3);
    const boxW = Math.min(maxBoxW, Math.ceil(maxMeasuredW + innerPadX * 2));
    const boxH = innerPadY * 2
      + titleLines.length * titleLineH
      + (detailLines.length ? Math.round(subFontPx * 0.25) + detailLines.length * subLineH : 0);

    const x = position.includes('right') ? imgW - margin - boxW : margin;
    const y = position.includes('bottom') ? imgH - margin - boxH : margin;

    drawRoundRect(ctx, x, y, boxW, boxH, Math.max(10, Math.round(titleFontPx * 0.52)));
    ctx.fillStyle = 'rgba(15, 17, 21, 0.72)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.round(titleFontPx * 0.06));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.stroke();

    ctx.textBaseline = 'top';
    let textY = y + innerPadY;
    ctx.font = `700 ${titleFontPx}px ${STAMP_FONT}`;
    ctx.fillStyle = '#FFFFFF';
    for (const line of titleLines) {
      ctx.fillText(line, x + innerPadX, textY);
      textY += titleLineH;
    }

    if (detailLines.length) {
      textY += Math.round(subFontPx * 0.22);
      ctx.font = `500 ${subFontPx}px ${STAMP_FONT}`;
      ctx.fillStyle = 'rgba(243, 244, 246, 0.88)';
      for (const line of detailLines) {
        ctx.fillText(line, x + innerPadX, textY);
        textY += subLineH;
      }
    }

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
      const gpsIfd = {};

      zeroth[global.piexif.ImageIFD.Software] = 'FotoFecha PWA';
      zeroth[global.piexif.ImageIFD.DateTime] = dateParts.exifDateString;

      if (meta.rawMake) {
        zeroth[global.piexif.ImageIFD.Make] = sanitizeAscii(meta.rawMake);
      }
      if (meta.rawModel) {
        zeroth[global.piexif.ImageIFD.Model] = sanitizeAscii(meta.rawModel);
      }

      const descParts = [sanitizeAscii(dateParts.primaryLine)];
      if (note && note.trim()) descParts.push(sanitizeAscii(note));
      zeroth[global.piexif.ImageIFD.ImageDescription] = descParts.filter(Boolean).join(' | ');

      exif[global.piexif.ExifIFD.DateTimeOriginal] = dateParts.exifDateString;
      exif[global.piexif.ExifIFD.DateTimeDigitized] = dateParts.exifDateString;

      const exifObj = { '0th': zeroth, Exif: exif };

      if (settings.showGps && meta.gps && global.piexif.GPSHelper) {
        gpsIfd[global.piexif.GPSIFD.GPSLatitudeRef] = meta.gps.lat >= 0 ? 'N' : 'S';
        gpsIfd[global.piexif.GPSIFD.GPSLatitude] = global.piexif.GPSHelper.degToDmsRational(Math.abs(meta.gps.lat));
        gpsIfd[global.piexif.GPSIFD.GPSLongitudeRef] = meta.gps.lng >= 0 ? 'E' : 'W';
        gpsIfd[global.piexif.GPSIFD.GPSLongitude] = global.piexif.GPSHelper.degToDmsRational(Math.abs(meta.gps.lng));
        exifObj.GPS = gpsIfd;
      }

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
