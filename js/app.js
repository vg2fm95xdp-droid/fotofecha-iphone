(function () {
  'use strict';

  const STORAGE_KEY = 'fotofecha_prefs_v1';
  const BANNER_DISMISSED_KEY = 'fotofecha_install_banner_dismissed';

  const STYLE_LABELS = {
    'footer-light': 'Pie para Word',
    'footer-dark': 'Pie oscuro',
    'corner-glass': 'Sello en esquina',
    'classic-camera': 'Cámara clásica'
  };

  const DEFAULT_PREFS = {
    style: 'footer-light',
    position: 'bottom-right',
    dateFormat: 'full',
    clockFormat: '12h',
    showSeconds: false,
    showCamera: true,
    showGps: true,
    preserveExif: true,
    outputSize: 'word',
    recipientEmail: '',
    defaultNote: '',
    applyNoteAll: false
  };

  const state = {
    prefs: loadPrefs(),
    photos: [],
    activeId: null,
    compareOriginal: false,
    customSubject: '',
    subjectEdited: false,
    renderTimer: null,
    toastTimer: null,
    nextId: 1
  };

  const el = {
    iosBanner: document.getElementById('ios-install-banner'),
    btnBannerHelp: document.getElementById('btn-banner-help'),
    btnDismissBanner: document.getElementById('btn-dismiss-banner'),
    btnOpenInstall: document.getElementById('btn-open-install'),
    inputGallery: document.getElementById('input-gallery'),
    inputCamera: document.getElementById('input-camera'),
    emptyState: document.getElementById('empty-state'),
    dropZone: document.getElementById('drop-zone'),
    btnPickGallery: document.getElementById('btn-pick-gallery'),
    btnTakeCamera: document.getElementById('btn-take-camera'),
    workspace: document.getElementById('workspace'),
    batchStrip: document.getElementById('batch-strip'),
    btnAddMore: document.getElementById('btn-add-more'),
    btnAddCamera: document.getElementById('btn-add-camera'),
    btnClearAll: document.getElementById('btn-clear-all'),
    previewCounter: document.getElementById('preview-counter'),
    btnToggleCompare: document.getElementById('btn-toggle-compare'),
    previewImage: document.getElementById('preview-image'),
    previewLoading: document.getElementById('preview-loading'),
    previewSpecs: document.getElementById('preview-specs'),
    previewExifSaved: document.getElementById('preview-exif-saved'),
    metaSourceBadge: document.getElementById('meta-source-badge'),
    metaDay: document.getElementById('meta-day'),
    metaDate: document.getElementById('meta-date'),
    metaTime: document.getElementById('meta-time'),
    metaCameraRow: document.getElementById('meta-camera-row'),
    metaCamera: document.getElementById('meta-camera'),
    metaGpsRow: document.getElementById('meta-gps-row'),
    metaGps: document.getElementById('meta-gps'),
    metaFilename: document.getElementById('meta-filename'),
    metaWarning: document.getElementById('meta-warning'),
    btnToggleManual: document.getElementById('btn-toggle-manual'),
    btnRestoreExif: document.getElementById('btn-restore-exif'),
    manualEditor: document.getElementById('manual-editor'),
    manualDate: document.getElementById('manual-date'),
    manualTime: document.getElementById('manual-time'),
    btnApplyManual: document.getElementById('btn-apply-manual'),
    styleSummaryLabel: document.getElementById('style-summary-label'),
    positionField: document.getElementById('position-field'),
    selectPosition: document.getElementById('select-position'),
    selectDateFormat: document.getElementById('select-date-format'),
    selectClockFormat: document.getElementById('select-clock-format'),
    selectOutputSize: document.getElementById('select-output-size'),
    inputNote: document.getElementById('input-note'),
    chkApplyNoteAll: document.getElementById('chk-apply-note-all'),
    chkShowSeconds: document.getElementById('chk-show-seconds'),
    chkShowCamera: document.getElementById('chk-show-camera'),
    chkShowGps: document.getElementById('chk-show-gps'),
    chkPreserveExif: document.getElementById('chk-preserve-exif'),
    emailSummaryLabel: document.getElementById('email-summary-label'),
    inputRecipient: document.getElementById('input-recipient'),
    btnCopyRecipient: document.getElementById('btn-copy-recipient'),
    inputEmailSubject: document.getElementById('input-email-subject'),
    inputEmailBody: document.getElementById('input-email-body'),
    actionBar: document.getElementById('action-bar'),
    btnSendEmail: document.getElementById('btn-send-email'),
    btnSendLabel: document.getElementById('btn-send-label'),
    btnCopyWord: document.getElementById('btn-copy-word'),
    btnSavePhoto: document.getElementById('btn-save-photo'),
    btnEmailOptions: document.getElementById('btn-email-options'),
    emailDialog: document.getElementById('email-dialog'),
    emailDialogHint: document.getElementById('email-dialog-hint'),
    dialogTo: document.getElementById('dialog-to'),
    dialogSubject: document.getElementById('dialog-subject'),
    dialogBody: document.getElementById('dialog-body'),
    btnDialogShare: document.getElementById('btn-dialog-share'),
    btnDialogDownloadMailto: document.getElementById('btn-dialog-download-mailto'),
    btnDialogCopyImage: document.getElementById('btn-dialog-copy-image'),
    btnDialogCopyText: document.getElementById('btn-dialog-copy-text'),
    installDialog: document.getElementById('install-dialog'),
    toast: document.getElementById('toast')
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.prefs));
    } catch {
      // Ignore storage quota / private mode issues
    }
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    el.toast.textContent = message;
    el.toast.hidden = false;
    state.toastTimer = window.setTimeout(() => {
      el.toast.hidden = true;
    }, 3200);
  }

  function getActivePhoto() {
    return state.photos.find((item) => item.id === state.activeId) || state.photos[0] || null;
  }

  function revokeItemUrls(item) {
    if (item.originalUrl) {
      URL.revokeObjectURL(item.originalUrl);
      item.originalUrl = null;
    }
    if (item.stampedUrl) {
      URL.revokeObjectURL(item.stampedUrl);
      item.stampedUrl = null;
    }
  }

  function applyPrefsToControls() {
    const radio = document.querySelector(`input[name="stamp-style"][value="${state.prefs.style}"]`);
    if (radio) radio.checked = true;
    el.selectPosition.value = state.prefs.position;
    el.selectDateFormat.value = state.prefs.dateFormat;
    el.selectClockFormat.value = state.prefs.clockFormat;
    el.selectOutputSize.value = state.prefs.outputSize;
    el.chkShowSeconds.checked = Boolean(state.prefs.showSeconds);
    el.chkShowCamera.checked = Boolean(state.prefs.showCamera);
    el.chkShowGps.checked = Boolean(state.prefs.showGps);
    el.chkPreserveExif.checked = Boolean(state.prefs.preserveExif);
    el.chkApplyNoteAll.checked = Boolean(state.prefs.applyNoteAll);
    el.inputRecipient.value = state.prefs.recipientEmail || '';
    el.styleSummaryLabel.textContent = STYLE_LABELS[state.prefs.style] || 'Pie para Word';
    el.positionField.hidden = state.prefs.style === 'footer-light' || state.prefs.style === 'footer-dark';
  }

  function updateInstallBanner() {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      dismissed = false;
    }
    el.iosBanner.hidden = dismissed || !window.FotoFechaShare.isIOS() || window.FotoFechaShare.isStandalone();
  }

  function computeUniqueSuffixes() {
    const counts = new Map();
    const suffixes = new Map();
    for (const item of state.photos) {
      const slug = window.FotoFechaExif.formatDateParts(item.meta.date, state.prefs).fileStampSlug;
      counts.set(slug, (counts.get(slug) || 0) + 1);
    }
    const seen = new Map();
    for (const item of state.photos) {
      const slug = window.FotoFechaExif.formatDateParts(item.meta.date, state.prefs).fileStampSlug;
      if (counts.get(slug) > 1) {
        const idx = (seen.get(slug) || 0) + 1;
        seen.set(slug, idx);
        suffixes.set(item.id, String(idx));
      } else {
        suffixes.set(item.id, '');
      }
    }
    return suffixes;
  }

  async function renderItem(item, suffix) {
    const version = (item.renderVersion || 0) + 1;
    item.renderVersion = version;
    item.rendering = true;

    if (item.id === state.activeId) {
      el.previewLoading.hidden = false;
    }

    try {
      const result = await window.FotoFechaStamper.renderStampedPhoto(item, state.prefs, suffix);
      if (item.renderVersion !== version) {
        URL.revokeObjectURL(result.previewUrl);
        return;
      }

      if (item.stampedUrl) {
        URL.revokeObjectURL(item.stampedUrl);
      }

      item.stampedUrl = result.previewUrl;
      item.stampedBlob = result.blob;
      item.stampedFile = result.file;
      item.outputWidth = result.width;
      item.outputHeight = result.height;
      item.outputSizeBytes = result.sizeBytes;
      item.exifEmbedded = result.exifEmbedded;
      item.rendering = false;

      if (item.id === state.activeId) {
        updateActivePreview();
      }
      updateEmailSummary();
      renderBatchStrip();
    } catch (err) {
      item.rendering = false;
      if (item.id === state.activeId) {
        el.previewLoading.hidden = true;
      }
      showToast(err && err.message ? err.message : 'No se pudo procesar la foto.');
    }
  }

  async function rerenderAll() {
    const suffixes = computeUniqueSuffixes();
    await Promise.all(state.photos.map((item) => renderItem(item, suffixes.get(item.id))));
  }

  function scheduleRerenderAll() {
    window.clearTimeout(state.renderTimer);
    state.renderTimer = window.setTimeout(() => {
      rerenderAll();
    }, 120);
  }

  async function handleFiles(fileList, fromCamera) {
    const files = Array.from(fileList || []).filter((file) => {
      if (!file) return false;
      if (file.type && file.type.startsWith('image/')) return true;
      return /\.(jpe?g|png|webp|heic|heif|tiff?|gif)$/i.test(file.name || '');
    });

    if (!files.length) {
      showToast('Selecciona un archivo de imagen válido.');
      return;
    }

    const newItems = [];
    for (const file of files) {
      const meta = await window.FotoFechaExif.extractMetadata(file, { fromCamera });
      const originalMeta = { ...meta, date: new Date(meta.date.getTime()) };
      const item = {
        id: state.nextId++,
        file,
        meta,
        originalMeta,
        originalUrl: URL.createObjectURL(file),
        stampedUrl: null,
        stampedBlob: null,
        stampedFile: null,
        outputWidth: 0,
        outputHeight: 0,
        outputSizeBytes: 0,
        exifEmbedded: false,
        note: state.prefs.applyNoteAll ? state.prefs.defaultNote : '',
        rendering: true,
        renderVersion: 0
      };
      state.photos.push(item);
      newItems.push(item);
    }

    state.activeId = newItems[0].id;
    state.compareOriginal = false;
    state.subjectEdited = false;

    updateLayoutVisibility();
    updateActiveUI();
    renderBatchStrip();

    const suffixes = computeUniqueSuffixes();
    await Promise.all(newItems.map((item) => renderItem(item, suffixes.get(item.id))));

    const count = newItems.length;
    showToast(count === 1 ? 'Foto cargada y fechada automáticamente.' : `${count} fotos cargadas y fechadas.`);
  }

  function updateLayoutVisibility() {
    const hasPhotos = state.photos.length > 0;
    el.emptyState.hidden = hasPhotos;
    el.workspace.hidden = !hasPhotos;
    el.actionBar.hidden = !hasPhotos;
    document.body.classList.toggle('has-photos', hasPhotos);

    if (hasPhotos) {
      const total = state.photos.length;
      el.btnSendLabel.textContent = total === 1
        ? 'Enviar Email'
        : `Enviar (${total})`;
      el.btnSendEmail.setAttribute(
        'aria-label',
        total === 1 ? 'Enviar foto por Email' : `Enviar ${total} fotos por Email`
      );
    }
  }

  function renderBatchStrip() {
    el.batchStrip.innerHTML = '';
    state.photos.forEach((item, index) => {
      const wrap = document.createElement('div');
      wrap.className = 'thumb-wrap';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb-btn';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', item.id === state.activeId ? 'true' : 'false');
      btn.setAttribute('aria-label', `Ver foto ${index + 1}: ${item.meta.originalFileName}`);

      const img = document.createElement('img');
      img.src = item.stampedUrl || item.originalUrl;
      img.alt = '';
      img.width = 56;
      img.height = 56;

      const dot = document.createElement('span');
      dot.className = 'thumb-dot';
      if (item.meta.source === 'exif') dot.classList.add('is-verified');
      dot.title = item.meta.sourceLabel;

      btn.appendChild(img);
      btn.appendChild(dot);
      btn.addEventListener('click', () => {
        state.activeId = item.id;
        state.compareOriginal = false;
        updateActiveUI();
        renderBatchStrip();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'thumb-remove';
      removeBtn.setAttribute('aria-label', `Quitar foto ${index + 1}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removePhoto(item.id);
      });

      wrap.appendChild(btn);
      wrap.appendChild(removeBtn);
      el.batchStrip.appendChild(wrap);
    });
  }

  function removePhoto(id) {
    const idx = state.photos.findIndex((item) => item.id === id);
    if (idx === -1) return;
    const [removed] = state.photos.splice(idx, 1);
    revokeItemUrls(removed);

    if (!state.photos.length) {
      state.activeId = null;
      state.subjectEdited = false;
      updateLayoutVisibility();
      return;
    }

    if (state.activeId === id) {
      const next = state.photos[Math.min(idx, state.photos.length - 1)];
      state.activeId = next.id;
    }

    state.compareOriginal = false;
    updateLayoutVisibility();
    updateActiveUI();
    renderBatchStrip();
    updateEmailSummary();
  }

  function clearAllPhotos() {
    state.photos.forEach(revokeItemUrls);
    state.photos = [];
    state.activeId = null;
    state.compareOriginal = false;
    state.subjectEdited = false;
    el.manualEditor.hidden = true;
    el.btnToggleManual.setAttribute('aria-expanded', 'false');
    updateLayoutVisibility();
  }

  function updateActivePreview() {
    const item = getActivePhoto();
    if (!item) return;

    const activeIndex = state.photos.findIndex((p) => p.id === item.id);
    el.previewCounter.textContent = `Foto ${activeIndex + 1} de ${state.photos.length}`;

    const src = state.compareOriginal
      ? item.originalUrl
      : (item.stampedUrl || item.originalUrl);

    if (el.previewImage.src !== src) {
      el.previewImage.src = src;
    }

    el.btnToggleCompare.setAttribute('aria-pressed', state.compareOriginal ? 'true' : 'false');
    el.btnToggleCompare.textContent = state.compareOriginal ? 'Ver con sello' : 'Ver original';
    el.previewLoading.hidden = !item.rendering;

    if (item.outputWidth && item.outputHeight && !state.compareOriginal) {
      el.previewSpecs.textContent = `${item.outputWidth} × ${item.outputHeight} px · ${window.FotoFechaExif.formatBytes(item.outputSizeBytes)}`;
      el.previewExifSaved.hidden = !item.exifEmbedded;
    } else if (state.compareOriginal) {
      el.previewSpecs.textContent = `Original · ${window.FotoFechaExif.formatBytes(item.meta.fileSize)}`;
      el.previewExifSaved.hidden = true;
    } else {
      el.previewSpecs.textContent = 'Preparando vista previa…';
      el.previewExifSaved.hidden = true;
    }
  }

  function updateActiveMetadata() {
    const item = getActivePhoto();
    if (!item) return;

    const parts = window.FotoFechaExif.formatDateParts(item.meta.date, state.prefs);

    el.metaDay.textContent = parts.dayName;
    el.metaDate.textContent = parts.dateFormatted;
    el.metaTime.textContent = parts.timeFormatted;
    el.metaFilename.textContent = item.meta.originalFileName;

    el.metaSourceBadge.textContent = item.meta.sourceLabel;
    el.metaSourceBadge.classList.remove('is-fallback', 'is-manual');
    if (item.meta.source === 'file') {
      el.metaSourceBadge.classList.add('is-fallback');
    } else if (item.meta.source === 'manual') {
      el.metaSourceBadge.classList.add('is-manual');
    }

    el.metaWarning.hidden = item.meta.source !== 'file';
    el.btnRestoreExif.hidden = item.meta.source !== 'manual';

    if (item.meta.camera) {
      el.metaCamera.textContent = item.meta.camera;
      el.metaCameraRow.hidden = false;
    } else {
      el.metaCameraRow.hidden = true;
    }

    if (item.meta.gps && item.meta.gps.formatted) {
      el.metaGps.textContent = item.meta.gps.formatted;
      el.metaGpsRow.hidden = false;
    } else {
      el.metaGpsRow.hidden = true;
    }

    el.manualDate.value = parts.dateInputValue;
    el.manualTime.value = parts.timeInputValue;
    el.inputNote.value = item.note || '';
  }

  function updateEmailSummary() {
    const payload = window.FotoFechaShare.buildEmailPayload(state.photos, state.prefs);
    if (!state.subjectEdited) {
      state.customSubject = payload.subject;
      el.inputEmailSubject.value = payload.subject;
    }
    el.inputEmailBody.value = payload.body;

    const recipient = (state.prefs.recipientEmail || '').trim();
    el.emailSummaryLabel.textContent = recipient ? recipient : 'Sin correo guardado';
  }

  function updateActiveUI() {
    updateActivePreview();
    updateActiveMetadata();
    updateEmailSummary();
  }

  function getReadyFiles() {
    return state.photos
      .map((item) => item.stampedFile)
      .filter(Boolean);
  }

  function openEmailDialog() {
    const payload = window.FotoFechaShare.buildEmailPayload(state.photos, state.prefs);
    el.dialogTo.value = state.prefs.recipientEmail || '';
    el.dialogSubject.value = state.subjectEdited ? state.customSubject : payload.subject;
    el.dialogBody.value = payload.body;

    const readyFiles = getReadyFiles();
    const canShare = window.FotoFechaShare.canShareFiles(readyFiles);
    el.btnDialogShare.hidden = !canShare;
    el.emailDialogHint.innerHTML = canShare
      ? 'En iPhone, toca <strong>Compartir con iPhone</strong> y elige <strong>Mail</strong>, <strong>Gmail</strong> u <strong>Outlook</strong> para adjuntar la foto automáticamente.'
      : 'Desde computadora o navegador sin hoja de compartir, pulsa <strong>Descargar foto(s) y abrir app de Correo</strong> y adjunta el archivo descargado.';

    if (typeof el.emailDialog.showModal === 'function') {
      el.emailDialog.showModal();
    }
  }

  async function onSendEmailClick() {
    const files = getReadyFiles();
    if (!files.length) {
      showToast('Espera un momento mientras se procesa la foto…');
      return;
    }

    const payload = window.FotoFechaShare.buildEmailPayload(state.photos, state.prefs);
    const subject = state.subjectEdited ? state.customSubject : payload.subject;

    // Call navigator.share directly before any await to preserve iOS Safari user gesture
    if (window.FotoFechaShare.canShareFiles(files)) {
      const result = await window.FotoFechaShare.shareFilesViaOS(files, subject, payload.body);
      if (result.shared) {
        showToast('Listo para enviar por email.');
        return;
      }
      if (result.cancelled) {
        return;
      }
    }

    openEmailDialog();
  }

  async function onSavePhotoClick() {
    const item = getActivePhoto();
    if (!item || !item.stampedFile) {
      showToast('Espera un momento mientras se procesa la foto…');
      return;
    }

    if (window.FotoFechaShare.isIOS() && window.FotoFechaShare.canShareFiles([item.stampedFile])) {
      const res = await window.FotoFechaShare.shareFilesViaOS([item.stampedFile], item.stampedFile.name, '');
      if (res.shared) {
        showToast('Elige «Guardar imagen» o «Guardar en Archivos».');
      }
      return;
    }

    window.FotoFechaShare.downloadFiles([item.stampedFile]);
    showToast(`Descargando ${item.stampedFile.name}`);
  }

  async function onCopyWordClick() {
    const item = getActivePhoto();
    if (!item) return;

    try {
      const pngPromise = window.FotoFechaStamper.renderPngBlob(item, state.prefs);
      await window.FotoFechaShare.copyImageToClipboard(pngPromise);
      showToast('Foto copiada. Ya puedes pegarla en Microsoft Word.');
    } catch (err) {
      showToast(err && err.message ? err.message : 'No se pudo copiar la imagen.');
    }
  }

  function wireDialogBackdropFallback(dialog) {
    if (!dialog) return;
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  }

  function registerEvents() {
    el.btnPickGallery.addEventListener('click', () => el.inputGallery.click());
    el.btnAddMore.addEventListener('click', () => el.inputGallery.click());
    el.btnTakeCamera.addEventListener('click', () => el.inputCamera.click());
    el.btnAddCamera.addEventListener('click', () => el.inputCamera.click());

    el.inputGallery.addEventListener('change', (e) => {
      handleFiles(e.target.files, false);
      e.target.value = '';
    });

    el.inputCamera.addEventListener('change', (e) => {
      handleFiles(e.target.files, true);
      e.target.value = '';
    });

    // Drag and drop
    ['dragenter', 'dragover'].forEach((evtName) => {
      el.dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        el.dropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach((evtName) => {
      el.dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        el.dropZone.classList.remove('drag-over');
      });
    });

    el.dropZone.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files.length) {
        handleFiles(e.dataTransfer.files, false);
      }
    });

    // Clipboard image paste
    document.addEventListener('paste', (e) => {
      if (!e.clipboardData || !e.clipboardData.files || !e.clipboardData.files.length) return;
      const imageFiles = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length) {
        e.preventDefault();
        handleFiles(imageFiles, false);
      }
    });

    el.btnClearAll.addEventListener('click', () => {
      clearAllPhotos();
      showToast('Se limpiaron las fotos.');
    });

    el.btnToggleCompare.addEventListener('click', () => {
      state.compareOriginal = !state.compareOriginal;
      updateActivePreview();
    });

    // Install dialog & banner
    el.btnOpenInstall.addEventListener('click', () => el.installDialog.showModal());
    el.btnBannerHelp.addEventListener('click', () => el.installDialog.showModal());
    el.btnDismissBanner.addEventListener('click', () => {
      el.iosBanner.hidden = true;
      try {
        localStorage.setItem(BANNER_DISMISSED_KEY, '1');
      } catch {
        // Ignore
      }
    });

    // Manual date/time editor
    el.btnToggleManual.addEventListener('click', () => {
      const opening = el.manualEditor.hidden;
      el.manualEditor.hidden = !opening;
      el.btnToggleManual.setAttribute('aria-expanded', opening ? 'true' : 'false');
    });

    el.btnApplyManual.addEventListener('click', () => {
      const item = getActivePhoto();
      if (!item) return;
      const parsedDate = window.FotoFechaExif.parseLocalInputs(el.manualDate.value, el.manualTime.value);
      if (!parsedDate) {
        showToast('Introduce una fecha válida.');
        return;
      }
      item.meta.date = parsedDate;
      item.meta.source = 'manual';
      item.meta.sourceLabel = window.FotoFechaExif.SOURCE_LABELS.manual;
      state.subjectEdited = false;
      updateActiveMetadata();
      const suffixes = computeUniqueSuffixes();
      renderItem(item, suffixes.get(item.id));
      el.manualEditor.hidden = true;
      el.btnToggleManual.setAttribute('aria-expanded', 'false');
      showToast('Fecha actualizada para esta foto.');
    });

    el.btnRestoreExif.addEventListener('click', () => {
      const item = getActivePhoto();
      if (!item || !item.originalMeta) return;
      item.meta = {
        ...item.originalMeta,
        date: new Date(item.originalMeta.date.getTime())
      };
      state.subjectEdited = false;
      updateActiveMetadata();
      const suffixes = computeUniqueSuffixes();
      renderItem(item, suffixes.get(item.id));
      showToast('Se restauró la fecha original.');
    });

    // Style & Word preferences
    document.querySelectorAll('input[name="stamp-style"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.prefs.style = e.target.value;
        savePrefs();
        el.styleSummaryLabel.textContent = STYLE_LABELS[state.prefs.style] || 'Pie para Word';
        el.positionField.hidden = state.prefs.style === 'footer-light' || state.prefs.style === 'footer-dark';
        rerenderAll();
      });
    });

    el.selectPosition.addEventListener('change', (e) => {
      state.prefs.position = e.target.value;
      savePrefs();
      rerenderAll();
    });

    el.selectDateFormat.addEventListener('change', (e) => {
      state.prefs.dateFormat = e.target.value;
      savePrefs();
      updateActiveMetadata();
      rerenderAll();
    });

    el.selectClockFormat.addEventListener('change', (e) => {
      state.prefs.clockFormat = e.target.value;
      savePrefs();
      updateActiveMetadata();
      rerenderAll();
    });

    el.selectOutputSize.addEventListener('change', (e) => {
      state.prefs.outputSize = e.target.value;
      savePrefs();
      rerenderAll();
    });

    el.inputNote.addEventListener('input', (e) => {
      const value = e.target.value;
      if (state.prefs.applyNoteAll) {
        state.prefs.defaultNote = value;
        savePrefs();
        state.photos.forEach((p) => { p.note = value; });
        scheduleRerenderAll();
      } else {
        const item = getActivePhoto();
        if (item) {
          item.note = value;
          window.clearTimeout(state.renderTimer);
          state.renderTimer = window.setTimeout(() => {
            const suffixes = computeUniqueSuffixes();
            renderItem(item, suffixes.get(item.id));
          }, 120);
        }
      }
      updateEmailSummary();
    });

    el.chkApplyNoteAll.addEventListener('change', (e) => {
      state.prefs.applyNoteAll = e.target.checked;
      if (e.target.checked) {
        state.prefs.defaultNote = el.inputNote.value;
        state.photos.forEach((p) => { p.note = el.inputNote.value; });
        rerenderAll();
      }
      savePrefs();
    });

    [
      [el.chkShowSeconds, 'showSeconds'],
      [el.chkShowCamera, 'showCamera'],
      [el.chkShowGps, 'showGps'],
      [el.chkPreserveExif, 'preserveExif']
    ].forEach(([node, key]) => {
      node.addEventListener('change', (e) => {
        state.prefs[key] = e.target.checked;
        savePrefs();
        updateActiveMetadata();
        rerenderAll();
      });
    });

    // Email controls
    el.inputRecipient.addEventListener('input', (e) => {
      state.prefs.recipientEmail = e.target.value.trim();
      savePrefs();
      updateEmailSummary();
    });

    el.btnCopyRecipient.addEventListener('click', async () => {
      const email = (state.prefs.recipientEmail || '').trim();
      if (!email) {
        showToast('Escribe primero un correo destino.');
        el.inputRecipient.focus();
        return;
      }
      try {
        await window.FotoFechaShare.copyTextToClipboard(email);
        showToast('Correo destino copiado.');
      } catch (err) {
        showToast(err.message);
      }
    });

    el.inputEmailSubject.addEventListener('input', (e) => {
      state.customSubject = e.target.value;
      state.subjectEdited = true;
    });

    // Sticky action bar
    el.btnSendEmail.addEventListener('click', onSendEmailClick);
    el.btnCopyWord.addEventListener('click', onCopyWordClick);
    el.btnSavePhoto.addEventListener('click', onSavePhotoClick);
    el.btnEmailOptions.addEventListener('click', openEmailDialog);

    // Email dialog actions
    el.dialogTo.addEventListener('input', (e) => {
      state.prefs.recipientEmail = e.target.value.trim();
      el.inputRecipient.value = state.prefs.recipientEmail;
      savePrefs();
      updateEmailSummary();
    });

    el.dialogSubject.addEventListener('input', (e) => {
      state.customSubject = e.target.value;
      state.subjectEdited = true;
      el.inputEmailSubject.value = e.target.value;
    });

    el.btnDialogShare.addEventListener('click', async () => {
      const files = getReadyFiles();
      const result = await window.FotoFechaShare.shareFilesViaOS(files, el.dialogSubject.value, el.dialogBody.value);
      if (result.shared) {
        el.emailDialog.close();
        showToast('Listo para enviar por email.');
      }
    });

    el.btnDialogDownloadMailto.addEventListener('click', () => {
      const files = getReadyFiles();
      if (files.length) {
        window.FotoFechaShare.downloadFiles(files);
      }
      window.FotoFechaShare.openMailto(el.dialogTo.value, el.dialogSubject.value, el.dialogBody.value);
      showToast('Foto(s) descargada(s). Adjúntalas en el correo que se abrió.');
    });

    el.btnDialogCopyImage.addEventListener('click', onCopyWordClick);

    el.btnDialogCopyText.addEventListener('click', async () => {
      try {
        await window.FotoFechaShare.copyTextToClipboard(el.dialogBody.value);
        showToast('Texto de metadatos copiado.');
      } catch (err) {
        showToast(err.message);
      }
    });

    wireDialogBackdropFallback(el.emailDialog);
    wireDialogBackdropFallback(el.installDialog);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
          console.warn('Service Worker no pudo registrarse:', err);
        });
      });
    }
  }

  applyPrefsToControls();
  updateInstallBanner();
  updateLayoutVisibility();
  registerEvents();
  registerServiceWorker();
})();
