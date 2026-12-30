(function (global) {
  'use strict';

  const WEEKDAYS_FULL = [
    'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'
  ];

  const WEEKDAYS_SHORT = [
    'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'
  ];

  const MONTHS_FULL = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  const SOURCE_LABELS = {
    exif: 'EXIF original',
    camera: 'Cámara en vivo',
    file: 'Fecha del archivo',
    manual: 'Ajustada manualmente'
  };

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  /**
   * Parses EXIF date values without UTC timezone shifting.
   */
  function parseExifDate(value) {
    if (!value) return null;

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return new Date(
        value.getFullYear(),
        value.getMonth(),
        value.getDate(),
        value.getHours(),
        value.getMinutes(),
        value.getSeconds(),
        value.getMilliseconds()
      );
    }

    if (typeof value === 'string') {
      const cleaned = value.trim();
      const match = cleaned.match(
        /^(\d{4})[:\-](\d{2})[:\-](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/
      );
      if (match) {
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const day = Number(match[3]);
        const hour = Number(match[4] || 0);
        const minute = Number(match[5] || 0);
        const second = Number(match[6] || 0);
        if (year >= 1970 && month >= 0 && month <= 11 && day >= 1 && day <= 31) {
          return new Date(year, month, day, hour, minute, second);
        }
      }
      const parsed = new Date(cleaned);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }

    return null;
  }

  function cleanCameraName(make, model) {
    const cleanMake = typeof make === 'string' ? make.replace(/\0/g, '').trim() : '';
    const cleanModel = typeof model === 'string' ? model.replace(/\0/g, '').trim() : '';

    if (!cleanMake && !cleanModel) return '';
    if (!cleanMake) return cleanModel;
    if (!cleanModel) return cleanMake;

    if (cleanModel.toLowerCase().startsWith(cleanMake.toLowerCase())) {
      return cleanModel;
    }
    return `${cleanMake} ${cleanModel}`;
  }

  function formatGps(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

    const latDir = lat >= 0 ? 'N' : 'S';
    const lngDir = lng >= 0 ? 'E' : 'O';
    return {
      lat,
      lng,
      formatted: `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`
    };
  }

  async function extractMetadata(file, options = {}) {
    const fromCamera = Boolean(options.fromCamera);
    let parsed = null;

    if (global.exifr && typeof global.exifr.parse === 'function') {
      try {
        parsed = await global.exifr.parse(file, {
          tiff: true,
          exif: true,
          gps: true,
          xmp: true
        });
      } catch (err) {
        console.warn('No se pudieron leer metadatos EXIF con exifr:', err);
        parsed = null;
      }
    }

    let date = null;
    let source = 'file';

    if (parsed) {
      date = parseExifDate(parsed.DateTimeOriginal)
        || parseExifDate(parsed.CreateDate)
        || parseExifDate(parsed.ModifyDate)
        || parseExifDate(parsed.DateTimeDigitized);
      if (date) {
        source = 'exif';
      }
    }

    if (!date) {
      if (fromCamera) {
        date = new Date();
        source = 'camera';
      } else if (file && typeof file.lastModified === 'number' && file.lastModified > 0) {
        date = new Date(file.lastModified);
        source = 'file';
      } else {
        date = new Date();
        source = 'file';
      }
    }

    const rawMake = parsed && typeof parsed.Make === 'string' ? parsed.Make.replace(/\0/g, '').trim() : '';
    const rawModel = parsed && typeof parsed.Model === 'string' ? parsed.Model.replace(/\0/g, '').trim() : '';
    const camera = cleanCameraName(rawMake, rawModel);

    let gps = null;
    if (parsed && Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) {
      gps = formatGps(parsed.latitude, parsed.longitude);
    }

    return {
      date,
      source,
      sourceLabel: SOURCE_LABELS[source] || SOURCE_LABELS.file,
      rawMake,
      rawModel,
      camera,
      gps,
      originalFileName: (file && file.name) ? file.name : 'foto.jpg',
      fileSize: (file && typeof file.size === 'number') ? file.size : 0
    };
  }

  function formatDateParts(dateInput, settings = {}) {
    const date = dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
      ? dateInput
      : new Date();

    const dateFormat = settings.dateFormat || 'full';
    const clockFormat = settings.clockFormat || '12h';
    const showSeconds = Boolean(settings.showSeconds);

    const dayIdx = date.getDay();
    const dayName = WEEKDAYS_FULL[dayIdx];
    const dayShort = WEEKDAYS_SHORT[dayIdx];
    const dd = pad2(date.getDate());
    const mm = pad2(date.getMonth() + 1);
    const yyyy = date.getFullYear();
    const monthName = MONTHS_FULL[date.getMonth()];

    const hours24 = date.getHours();
    const mins = pad2(date.getMinutes());
    const secs = pad2(date.getSeconds());

    let timeFormatted;
    if (clockFormat === '24h') {
      timeFormatted = showSeconds ? `${pad2(hours24)}:${mins}:${secs}` : `${pad2(hours24)}:${mins}`;
    } else {
      const period = hours24 >= 12 ? 'PM' : 'AM';
      const hours12 = hours24 % 12 || 12;
      timeFormatted = showSeconds
        ? `${hours12}:${mins}:${secs} ${period}`
        : `${hours12}:${mins} ${period}`;
    }

    const longDate = `${date.getDate()} de ${monthName} de ${yyyy}`;
    let dateLine;
    switch (dateFormat) {
      case 'short':
        dateLine = `${dayShort} ${dd}/${mm}/${yyyy}`;
        break;
      case 'numeric':
        dateLine = `${dd}/${mm}/${yyyy} (${dayName})`;
        break;
      case 'iso':
        dateLine = `${yyyy}-${mm}-${dd} · ${dayName}`;
        break;
      case 'full':
      default:
        dateLine = `${dayName}, ${longDate}`;
        break;
    }

    const primaryLine = `${dateLine} · ${timeFormatted}`;
    const exifDateString = `${yyyy}:${mm}:${dd} ${pad2(hours24)}:${mins}:${secs}`;
    const dateInputValue = `${yyyy}-${mm}-${dd}`;
    const timeInputValue = `${pad2(hours24)}:${mins}:${secs}`;
    const dayAscii = stripAccents(dayName).replace(/[^A-Za-z0-9]/g, '');
    const fileStampSlug = `FotoFecha_${yyyy}-${mm}-${dd}_${pad2(hours24)}-${mins}_${dayAscii}`;

    return {
      dayName,
      dayShort,
      dateFormatted: longDate,
      dateLine,
      timeFormatted,
      primaryLine,
      exifDateString,
      dateInputValue,
      timeInputValue,
      fileStampSlug
    };
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  global.FotoFechaExif = {
    SOURCE_LABELS,
    stripAccents,
    extractMetadata,
    formatDateParts,
    formatBytes,
    parseLocalInputs(dateStr, timeStr) {
      const dMatch = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!dMatch) return null;
      const tMatch = String(timeStr || '00:00:00').match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
      const hour = tMatch ? Number(tMatch[1]) : 0;
      const minute = tMatch ? Number(tMatch[2]) : 0;
      const second = tMatch && tMatch[3] ? Number(tMatch[3]) : 0;
      return new Date(Number(dMatch[1]), Number(dMatch[2]) - 1, Number(dMatch[3]), hour, minute, second);
    }
  };
})(window);
