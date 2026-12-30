(function (global) {
  'use strict';

  function isIOS() {
    const ua = navigator.userAgent || '';
    const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return /iPhone|iPad|iPod/i.test(ua) || touchMac;
  }

  function isStandalone() {
    return window.navigator.standalone === true
      || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function canShareFiles(files) {
    if (!files || !files.length) return false;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }

  function buildEmailPayload(items, settings) {
    if (!items || !items.length) {
      return { subject: 'FotoFecha — Photos with date & time', body: '' };
    }

    const first = items[0];
    const firstParts = global.FotoFechaExif.formatDateParts(first.meta.date, settings);

    let subject;
    if (items.length === 1) {
      const noteTag = first.note && first.note.trim() ? ` — ${first.note.trim()}` : '';
      subject = `Photo — ${firstParts.dayName}, ${firstParts.dateFormatted} (${firstParts.timeFormatted})${noteTag}`;
    } else {
      subject = `${items.length} timestamped photos — ${firstParts.dayName}, ${firstParts.dateFormatted}`;
    }

    const lines = [];
    if (items.length === 1) {
      lines.push('Photo prepared with verified date and time (ready to insert into Microsoft Word):');
      lines.push('');
    } else {
      lines.push(`${items.length} photos prepared with verified date and time (ready to insert into Microsoft Word):`);
      lines.push('');
    }

    items.forEach((item, idx) => {
      const parts = global.FotoFechaExif.formatDateParts(item.meta.date, settings);
      const header = items.length > 1 ? `Photo ${idx + 1}: ` : '';
      const fileLabel = item.stampedFile ? item.stampedFile.name : item.meta.originalFileName;
      lines.push(`${header}${parts.primaryLine}`);
      lines.push(`• File: ${fileLabel}`);
      lines.push(`• Date source: ${item.meta.sourceLabel}`);
      if (item.note && item.note.trim()) {
        lines.push(`• Note / Project: ${item.note.trim()}`);
      }
      lines.push('');
    });

    lines.push('Generated with FotoFecha.');

    return {
      subject,
      body: lines.join('\n')
    };
  }

  /**
   * Calls navigator.share directly inside a click handler so iOS Safari preserves user gesture.
   */
  async function shareFilesViaOS(files, title, text) {
    if (!canShareFiles(files)) {
      return { fallbackNeeded: true };
    }

    try {
      await navigator.share({ files, title, text });
      return { shared: true };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { cancelled: true };
      }
      // Retry with files only in case target rejects combined title/text/files
      try {
        await navigator.share({ files });
        return { shared: true };
      } catch (err2) {
        if (err2 && err2.name === 'AbortError') {
          return { cancelled: true };
        }
        return { fallbackNeeded: true, error: err2 || err };
      }
    }
  }

  function openMailto(to, subject, body) {
    const recipient = encodeURIComponent(String(to || '').trim());
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    const query = params.length ? `?${params.join('&')}` : '';
    const href = `mailto:${recipient}${query}`;

    const link = document.createElement('a');
    link.href = href;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadFiles(files) {
    if (!files || !files.length) return;
    files.forEach((file, index) => {
      window.setTimeout(() => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, index * 250);
    });
  }

  async function copyImageToClipboard(pngBlobPromise) {
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof global.ClipboardItem !== 'function') {
      throw new Error('Your browser cannot copy images directly. Use "Save" or "Send Email".');
    }

    // Passing a Promise inside ClipboardItem keeps the user gesture active on Safari
    const mimeItem = new global.ClipboardItem({
      'image/png': Promise.resolve(pngBlobPromise)
    });
    await navigator.clipboard.write([mimeItem]);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    helper.remove();
    if (!ok) {
      throw new Error('Could not copy text.');
    }
  }

  global.FotoFechaShare = {
    isIOS,
    isStandalone,
    canShareFiles,
    buildEmailPayload,
    shareFilesViaOS,
    openMailto,
    downloadFiles,
    copyImageToClipboard,
    copyTextToClipboard
  };
})(window);
