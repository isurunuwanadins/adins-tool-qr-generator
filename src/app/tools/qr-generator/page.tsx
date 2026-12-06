"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import {
  ChevronLeft,
  QrCode,
  Download,
  Copy,
  Check,
  Wifi,
  Link2,
  Mail,
  Phone,
  UserCheck,
  MessageSquare,
  MapPin,
  Palette,
  Sun,
  Moon,
  Save,
  Trash2,
  ImagePlus,
  Printer,
  FileCode,
  FileText,
  Sparkles,
  CheckCircle2,
  X,
  Calendar,
  Layers,
  ArrowLeftRight,
  ScanLine,
} from 'lucide-react';

type QrType = 'url' | 'wifi' | 'vcard' | 'whatsapp' | 'sms' | 'event' | 'email' | 'phone' | 'location' | 'text' | 'batch';
type EccLevel = 'L' | 'M' | 'Q' | 'H';
type FrameStyle = 'none' | 'card' | 'badge';

interface SavedQrItem {
  id: string;
  name: string;
  qrType: QrType;
  payload: string;
  fgColor: string;
  bgColor: string;
  caption: string;
  savedAt: string;
}

const LOCAL_QR_STORAGE_KEY = 'adins_qr_studio_saved_v1';

const QR_TYPES: Array<{ id: QrType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'url', label: 'Website URL', icon: Link2 },
  { id: 'wifi', label: 'Wi-Fi Network', icon: Wifi },
  { id: 'vcard', label: 'vCard Contact', icon: UserCheck },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { id: 'sms', label: 'SMS Message', icon: MessageSquare },
  { id: 'event', label: 'Calendar Event', icon: Calendar },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone Call', icon: Phone },
  { id: 'location', label: 'GPS Map Pin', icon: MapPin },
  { id: 'text', label: 'Plain Text', icon: QrCode },
  { id: 'batch', label: 'Batch Multi-QR', icon: Layers },
];

export default function QrGeneratorPage() {
  const [qrName, setQrName] = useState('My QR Code');
  const [qrType, setQrType] = useState<QrType>('url');

  // Payload Inputs
  const [textValue, setTextValue] = useState('https://');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');

  const [vcardName, setVcardName] = useState('');
  const [vcardPhone, setVcardPhone] = useState('');
  const [vcardEmail, setVcardEmail] = useState('');
  const [vcardCompany, setVcardCompany] = useState('');

  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');

  const [smsPhone, setSmsPhone] = useState('');
  const [smsBody, setSmsBody] = useState('');

  const [eventTitle, setEventTitle] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventStart, setEventStart] = useState('');

  const [batchLines, setBatchLines] = useState('https://adins.lk\nhttps://adins.lk/tools\nhttps://adins.lk/portfolio');

  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');

  // Styling & Branding
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [size, setSize] = useState<number>(512);
  const [ecc, setEcc] = useState<EccLevel>('M');
  const [margin, setMargin] = useState<number>(2);
  const [caption, setCaption] = useState<string>('');
  const [frameStyle, setFrameStyle] = useState<FrameStyle>('none');
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const decodeInputRef = useRef<HTMLInputElement>(null);

  // UI & Theme
  const [isDark, setIsDark] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedQrItem[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvgString, setQrSvgString] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    try {
      const raw = localStorage.getItem(LOCAL_QR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedItems(parsed);
      }
    } catch {}
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  // Build QR payload
  const qrPayload = useMemo(() => {
    if (qrType === 'wifi') {
      return `WIFI:T:${wifiEncryption};S:${wifiSsid};P:${wifiPassword};;`;
    }
    if (qrType === 'vcard') {
      return `BEGIN:VCARD\nVERSION:3.0\nN:${vcardName}\nFN:${vcardName}\nORG:${vcardCompany}\nTEL:${vcardPhone}\nEMAIL:${vcardEmail}\nEND:VCARD`;
    }
    if (qrType === 'whatsapp') {
      const cleanPhone = waPhone.replace(/[^0-9]/g, '');
      return `https://wa.me/${cleanPhone}${waMessage ? `?text=${encodeURIComponent(waMessage)}` : ''}`;
    }
    if (qrType === 'sms') {
      return `sms:${smsPhone}${smsBody ? `?body=${encodeURIComponent(smsBody)}` : ''}`;
    }
    if (qrType === 'event') {
      const dt = eventStart ? eventStart.replace(/[-:]/g, '') + '00' : '20261206T090000';
      return `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${eventTitle || 'Event'}\nLOCATION:${eventLocation}\nDTSTART:${dt}\nEND:VEVENT\nEND:VCALENDAR`;
    }
    if (qrType === 'batch') {
      return batchLines.split('\n').map((s) => s.trim()).find(Boolean) || 'https://adins.lk';
    }
    if (qrType === 'email') return `mailto:${textValue}`;
    if (qrType === 'phone') return `tel:${textValue}`;
    if (qrType === 'location') return `https://maps.google.com/?q=${lat || '0'},${lng || '0'}`;
    return textValue || ' ';
  }, [qrType, textValue, wifiEncryption, wifiSsid, wifiPassword, vcardName, vcardCompany, vcardPhone, vcardEmail, waPhone, waMessage, smsPhone, smsBody, eventTitle, eventLocation, eventStart, batchLines, lat, lng]);

  // Render QR offline to Canvas + SVG
  useEffect(() => {
    let active = true;
    const renderQr = async () => {
      const data = qrPayload.trim() || 'https://adins.lk';
      const effectiveEcc: EccLevel = logoDataUrl ? 'H' : ecc;
      try {
        const svg = await QRCode.toString(data, {
          type: 'svg',
          width: size,
          margin,
          errorCorrectionLevel: effectiveEcc,
          color: { dark: fgColor, light: bgColor },
        });
        if (active) setQrSvgString(svg);

        const canvas = canvasRef.current;
        if (!canvas) return;
        const captionH = caption.trim() ? Math.round(size * 0.12) : 0;
        canvas.width = size;
        canvas.height = size + captionH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const qrCanvas = document.createElement('canvas');
        await QRCode.toCanvas(qrCanvas, data, {
          width: size,
          margin,
          errorCorrectionLevel: effectiveEcc,
          color: { dark: fgColor, light: bgColor },
        });
        ctx.drawImage(qrCanvas, 0, 0);

        if (logoDataUrl) {
          const img = new Image();
          img.src = logoDataUrl;
          await new Promise((res) => {
            img.onload = res;
            img.onerror = res;
          });
          const logoSize = Math.round(size * 0.2);
          const lx = Math.round((size - logoSize) / 2);
          const ly = Math.round((size - logoSize) / 2);
          ctx.fillStyle = bgColor;
          ctx.fillRect(lx - 6, ly - 6, logoSize + 12, logoSize + 12);
          ctx.drawImage(img, lx, ly, logoSize, logoSize);
        }

        if (caption.trim() || frameStyle !== 'none') {
          if (frameStyle === 'card') {
            ctx.strokeStyle = fgColor;
            ctx.lineWidth = Math.max(4, Math.round(size * 0.015));
            ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
          }
          if (caption.trim()) {
            if (frameStyle === 'badge') {
              ctx.fillStyle = fgColor;
              const pillW = Math.min(size - 24, Math.max(size * 0.55, caption.trim().length * size * 0.036 + 32));
              const pillH = Math.round(captionH * 0.72);
              const px = (size - pillW) / 2;
              const py = size + (captionH - pillH) / 2 - 4;
              ctx.beginPath();
              ctx.roundRect(px, py, pillW, pillH, pillH / 2);
              ctx.fill();
              ctx.fillStyle = bgColor;
            } else {
              ctx.fillStyle = fgColor;
            }
            ctx.font = `700 ${Math.max(14, Math.round(size * 0.055))}px Inter, system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(caption.trim(), size / 2, size + captionH / 2 - 4);
          }
        }

        if (active) setQrDataUrl(canvas.toDataURL('image/png'));
      } catch {}
    };
    renderQr();
    return () => {
      active = false;
    };
  }, [qrPayload, size, margin, ecc, fgColor, bgColor, caption, frameStyle, logoDataUrl]);

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${(qrName || 'qr-code').replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
    showToast('Downloaded PNG');
  };

  const handleDownloadJpg = () => {
    if (!canvasRef.current) return;
    const jpgUrl = canvasRef.current.toDataURL('image/jpeg', 0.94);
    const a = document.createElement('a');
    a.href = jpgUrl;
    a.download = `${(qrName || 'qr-code').replace(/\s+/g, '-').toLowerCase()}.jpg`;
    a.click();
    showToast('Downloaded JPG');
  };

  const handleBatchDownload = async () => {
    const items = batchLines.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 15);
    if (items.length === 0) {
      showToast('Enter at least one line for batch QR');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const url = await QRCode.toDataURL(items[i], {
        width: size,
        margin,
        errorCorrectionLevel: ecc,
        color: { dark: fgColor, light: bgColor },
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `batch-qr-${i + 1}.png`;
      a.click();
    }
    showToast(`Downloaded ${items.length} QR PNG(s)`);
  };

  const handleDecodeQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const Detector = (window as any).BarcodeDetector;
      if (!Detector) {
        showToast('QR image decoding requires Chrome/Edge BarcodeDetector support');
        return;
      }
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const results = await detector.detect(bitmap);
      if (results?.[0]?.rawValue) {
        setQrType('text');
        setTextValue(results[0].rawValue);
        showToast(`Decoded QR: ${results[0].rawValue.slice(0, 40)}`);
      } else {
        showToast('No QR code detected in image');
      }
    } catch {
      showToast('Could not decode QR image');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSvg = () => {
    if (!qrSvgString) return;
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(qrName || 'qr-code').replace(/\s+/g, '-').toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded SVG');
  };

  const handleExportPdf = async () => {
    if (!qrDataUrl) return;
    try {
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595, 842]);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pngBytes = await fetch(qrDataUrl).then((r) => r.arrayBuffer());
      const embedded = await pdfDoc.embedPng(pngBytes);

      const drawSize = 320;
      const x = (595 - drawSize) / 2;
      const y = (842 - drawSize) / 2 + 20;

      page.drawText(qrName || 'QR Code', {
        x: 72,
        y: 760,
        size: 18,
        font: boldFont,
        color: rgb(0.06, 0.09, 0.16),
      });

      page.drawImage(embedded, {
        x,
        y,
        width: drawSize,
        height: drawSize * ((canvasRef.current?.height || size) / size),
      });

      const out = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(out)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(qrName || 'qr-code').replace(/\s+/g, '-').toLowerCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported PDF');
    } catch {
      showToast('Could not export PDF');
    }
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((res) => canvasRef.current?.toBlob(res, 'image/png'));
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedImg(true);
        setTimeout(() => setCopiedImg(false), 1800);
        showToast('QR image copied to clipboard');
      }
    } catch {
      showToast('Use Download PNG in this browser');
    }
  };

  const handleSaveLocal = () => {
    const entry: SavedQrItem = {
      id: `qr-${Date.now()}`,
      name: qrName || 'QR Code',
      qrType,
      payload: qrPayload,
      fgColor,
      bgColor,
      caption,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [entry, ...savedItems].slice(0, 20);
    setSavedItems(next);
    try {
      localStorage.setItem(LOCAL_QR_STORAGE_KEY, JSON.stringify(next));
      showToast('Saved QR locally');
    } catch {}
  };

  const handleLoadSaved = (item: SavedQrItem) => {
    setQrName(item.name);
    setQrType('text');
    setTextValue(item.payload);
    setFgColor(item.fgColor);
    setBgColor(item.bgColor);
    setCaption(item.caption);
    showToast(`Loaded "${item.name}"`);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedItems.filter((s) => s.id !== id);
    setSavedItems(next);
    try {
      localStorage.setItem(LOCAL_QR_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[90] w-full h-[100dvh] overflow-hidden flex flex-col bg-[#F3F5F8] dark:bg-[#0B0F17] text-[#0F172A] dark:text-slate-100 transition-colors">
      <input
        ref={decodeInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleDecodeQrImage}
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            if (typeof r.result === 'string') setLogoDataUrl(r.result);
          };
          r.readAsDataURL(f);
          e.target.value = '';
        }}
      />

      {/* TOP BAR */}
      <header className="h-[52px] shrink-0 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[12px] font-semibold shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Tools</span>
            <span className="sm:hidden">Tools</span>
          </Link>

          <div className="min-w-0">
            <input
              type="text"
              value={qrName}
              onChange={(e) => setQrName(e.target.value)}
              className="text-[14px] font-semibold bg-transparent outline-none border-b border-transparent focus:border-[#2563EB] truncate w-40 sm:w-64"
            />
            <div className="text-[11px] text-[#94A3B8] truncate">Pro QR Code Studio • 100% Offline</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          <button
            type="button"
            onClick={handleSaveLocal}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden sm:inline">Save Local</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-blue-500" /> .SVG
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-500" /> .PDF
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Download .PNG
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT RAIL: QR TYPES & LOCAL SAVED */}
        <aside className="hidden md:flex flex-col w-[230px] shrink-0 bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-slate-800 hidden md:flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#E5E7EB] dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">QR Code Type</div>
            <div className="space-y-1">
              {QR_TYPES.map((t) => {
                const Icon = t.icon;
                const active = qrType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQrType(t.id)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-[#EFF6FF] dark:bg-blue-600/20 text-[#2563EB] dark:text-blue-400'
                        : 'text-[#475569] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Saved QRs ({savedItems.length})
            </div>
            {savedItems.length === 0 ? (
              <p className="text-[11px] text-slate-400">Click Save Local to keep QR presets offline.</p>
            ) : (
              <div className="space-y-1.5">
                {savedItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleLoadSaved(item)}
                    className="group p-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-transparent hover:border-[#2563EB]/40 cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.savedAt}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSaved(item.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER: PAYLOAD & STYLING */}
        <section className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 min-w-0">
          {toastMsg && (
            <div className="fixed top-20 right-6 z-50 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {toastMsg}
            </div>
          )}

          {/* Mobile Type Selector */}
          <div className="flex md:hidden gap-1.5 overflow-x-auto pb-1">
            {QR_TYPES.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQrType(t.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    qrType === t.id
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white dark:bg-slate-800 border-[#E5E7EB] dark:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Form Column */}
            <div className="xl:col-span-7 space-y-5">
              {/* Payload Card */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" /> 1. Payload Details
                </h2>

                {qrType === 'wifi' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Network Name (SSID)</label>
                      <input type="text" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="e.g. Office_WiFi" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">Password</label>
                        <input type="text" value={wifiPassword} onChange={(e) => setWifiPassword(e.target.value)} placeholder="Wi-Fi Password" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">Security</label>
                        <select value={wifiEncryption} onChange={(e) => setWifiEncryption(e.target.value as 'WPA' | 'WEP' | 'nopass')} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none">
                          <option value="WPA">WPA / WPA2 / WPA3</option>
                          <option value="WEP">WEP</option>
                          <option value="nopass">Open (No Password)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {qrType === 'vcard' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Full Name</label>
                      <input type="text" value={vcardName} onChange={(e) => setVcardName(e.target.value)} placeholder="John Doe" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Phone</label>
                      <input type="text" value={vcardPhone} onChange={(e) => setVcardPhone(e.target.value)} placeholder="+1 555 0100" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Email</label>
                      <input type="email" value={vcardEmail} onChange={(e) => setVcardEmail(e.target.value)} placeholder="name@company.com" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Company</label>
                      <input type="text" value={vcardCompany} onChange={(e) => setVcardCompany(e.target.value)} placeholder="Company Name" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                  </div>
                )}

                {qrType === 'whatsapp' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">WhatsApp Number (with country code)</label>
                      <input type="text" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} placeholder="94771234567" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Pre-filled Message</label>
                      <textarea rows={2} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} placeholder="Hello!" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                  </div>
                )}

                {qrType === 'sms' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Phone Number</label>
                      <input type="text" value={smsPhone} onChange={(e) => setSmsPhone(e.target.value)} placeholder="+1 555 0100" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">SMS Message</label>
                      <textarea rows={2} value={smsBody} onChange={(e) => setSmsBody(e.target.value)} placeholder="Type SMS text..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                  </div>
                )}

                {qrType === 'event' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Event Title</label>
                      <input type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Product Launch" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">Location</label>
                        <input type="text" value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Main Hall" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">Start Date &amp; Time</label>
                        <input type="datetime-local" value={eventStart} onChange={(e) => setEventStart(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                      </div>
                    </div>
                  </div>
                )}

                {qrType === 'batch' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Batch Lines (1 QR per line, max 15)</label>
                      <textarea rows={4} value={batchLines} onChange={(e) => setBatchLines(e.target.value)} className="w-full p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <button type="button" onClick={handleBatchDownload} className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold cursor-pointer">
                      Generate &amp; Download All Batch PNGs
                    </button>
                  </div>
                )}

                {qrType === 'location' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Latitude</label>
                      <input type="text" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="6.9271" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-500 mb-1">Longitude</label>
                      <input type="text" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="79.8612" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono outline-none" />
                    </div>
                  </div>
                )}

                {(qrType === 'url' || qrType === 'text' || qrType === 'email' || qrType === 'phone') && (
                  <div className="text-xs">
                    <label className="block font-semibold text-slate-500 mb-1">
                      {qrType === 'url' ? 'Website URL' : qrType === 'email' ? 'Email Address' : qrType === 'phone' ? 'Phone Number' : 'Text Content'}
                    </label>
                    <textarea
                      rows={3}
                      value={textValue}
                      onChange={(e) => setTextValue(e.target.value)}
                      placeholder={qrType === 'url' ? 'https://example.com' : 'Enter content...'}
                      className="w-full p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-mono text-sm outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Design & Branding Card */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#2563EB]" /> 2. Style, Logo &amp; Quality
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-slate-500 mr-1">Themes:</span>
                    {[
                      { label: 'Classic', fg: '#0F172A', bg: '#FFFFFF' },
                      { label: 'Cobalt', fg: '#1D4ED8', bg: '#EFF6FF' },
                      { label: 'Emerald', fg: '#047857', bg: '#ECFDF5' },
                      { label: 'Midnight', fg: '#F8FAFC', bg: '#0F172A' },
                      { label: 'Sunset', fg: '#9A3412', bg: '#FFF7ED' },
                    ].map((th) => (
                      <button
                        key={th.label}
                        type="button"
                        onClick={() => { setFgColor(th.fg); setBgColor(th.bg); }}
                        className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 font-semibold cursor-pointer hover:border-[#2563EB]"
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => { const prevFg = fgColor; setFgColor(bgColor); setBgColor(prevFg); }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3 h-3" /> Invert
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1.5">Foreground Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="w-9 h-9 rounded-lg cursor-pointer border border-[#CBD5E1] dark:border-slate-700 bg-transparent p-0.5" />
                      {['#0F172A', '#2563EB', '#10B981', '#8B5CF6', '#EF4444'].map((c) => (
                        <button key={c} type="button" onClick={() => setFgColor(c)} className="w-6 h-6 rounded-full border border-slate-300 cursor-pointer" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1.5">Background Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-9 h-9 rounded-lg cursor-pointer border border-[#CBD5E1] dark:border-slate-700 bg-transparent p-0.5" />
                      {['#FFFFFF', '#F8FAFC', '#FEF3C7', '#EFF6FF'].map((c) => (
                        <button key={c} type="button" onClick={() => setBgColor(c)} className="w-6 h-6 rounded-full border border-slate-300 cursor-pointer" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Resolution</label>
                    <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none">
                      <option value={300}>300 × 300 px</option>
                      <option value={512}>512 × 512 px</option>
                      <option value={1024}>1024 × 1024 px</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Error Correction</label>
                    <select value={ecc} onChange={(e) => setEcc(e.target.value as EccLevel)} className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none">
                      <option value="L">L (7%)</option>
                      <option value="M">M (15%)</option>
                      <option value="Q">Q (25%)</option>
                      <option value="H">H (30% Best)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Quiet Margin</label>
                    <select value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none">
                      <option value={0}>0 (None)</option>
                      <option value={1}>1 (Compact)</option>
                      <option value={2}>2 (Standard)</option>
                      <option value={4}>4 (Wide)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Bottom Frame Caption</label>
                    <input type="text" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. SCAN ME" className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Frame Style</label>
                    <select value={frameStyle} onChange={(e) => setFrameStyle(e.target.value as FrameStyle)} className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 outline-none">
                      <option value="none">Clean (No Frame)</option>
                      <option value="card">Bordered Card</option>
                      <option value="badge">Pill Badge</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Center Logo (Optional)</label>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => logoInputRef.current?.click()} className="flex-1 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#2563EB]" /> {logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                      </button>
                      {logoDataUrl && (
                        <button type="button" onClick={() => setLogoDataUrl('')} className="p-2 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Preview Column */}
            <div className="xl:col-span-5">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-800 shadow-md flex flex-col items-center space-y-5 sticky top-4">
                <div className="w-full flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Offline Preview</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                    {size}×{size}px
                  </span>
                </div>

                <div
                  className="p-5 rounded-2xl border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center"
                  style={{
                    backgroundColor: isDark ? '#0B0F17' : '#F3F5F8',
                    backgroundImage: isDark
                      ? 'radial-gradient(#1E293B 1.25px, transparent 1.25px)'
                      : 'radial-gradient(#CBD5E1 1.25px, transparent 1.25px)',
                    backgroundSize: '16px 16px',
                  }}
                >
                  <canvas ref={canvasRef} className="max-w-[260px] w-full h-auto rounded-xl shadow-md" />
                </div>

                <div className="w-full grid grid-cols-2 gap-2 text-xs">
                  <button type="button" onClick={handleDownloadPng} className="py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Download PNG
                  </button>
                  <button type="button" onClick={handleCopyImage} className="py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    {copiedImg ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedImg ? 'Copied!' : 'Copy Image'}
                  </button>
                  <button type="button" onClick={handleDownloadSvg} className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    <FileCode className="w-3.5 h-3.5 text-blue-500" /> Export SVG
                  </button>
                  <button type="button" onClick={handleDownloadJpg} className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    <Download className="w-3.5 h-3.5 text-emerald-500" /> Export JPG
                  </button>
                  <button type="button" onClick={handleExportPdf} className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    <FileText className="w-3.5 h-3.5 text-rose-500" /> Export PDF
                  </button>
                  <button type="button" onClick={() => decodeInputRef.current?.click()} className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                    <ScanLine className="w-3.5 h-3.5 text-violet-500" /> Scan QR Image
                  </button>
                </div>

                <div className="w-full pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(qrPayload).catch(() => {});
                      setCopiedPayload(true);
                      setTimeout(() => setCopiedPayload(false), 1800);
                    }}
                    className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPayload ? 'Payload Copied' : 'Copy Raw Payload'}
                  </button>
                  <button type="button" onClick={() => window.print()} className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 cursor-pointer">
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Isuru Sameera (https://adins.lk)
