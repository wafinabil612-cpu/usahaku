"use client";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { Notice, SubmitButton, type FormState } from "./ui";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function ActionForm({ action, children, submit = "Simpan", className, resetOnOk = false, variant }: {
  action: Action; children?: React.ReactNode; submit?: string; className?: string; resetOnOk?: boolean; variant?: "primary" | "quiet";
}) {
  const [state, act] = useFormState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={act} className={className ?? "space-y-3"}>
      <Notice state={state} />
      {children}
      <SubmitButton variant={variant}>{submit}</SubmitButton>
    </form>
  );
}

export function ConfirmAction({ action, label, title, text, children, danger = true }: {
  action: Action; label: string; title: string; text?: string; children?: React.ReactNode; danger?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, act] = useFormState(action, {});
  useEffect(() => { if (state.ok) ref.current?.close(); }, [state]);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()}
        className={`h-10 rounded-md border px-3 text-sm font-medium ${danger ? "border-red-200 text-red-800 hover:bg-red-50" : "border-ink-200 hover:bg-ink-100"}`}>{label}</button>
      <dialog ref={ref} className="w-[min(92vw,26rem)] rounded-lg p-0 backdrop:bg-black/40">
        <form action={act} className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">{title}</h2>
          {text && <p className="text-sm text-ink-600">{text}</p>}
          {children}
          <Notice state={state} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="h-11 rounded-md border border-ink-200 px-4">Batal</button>
            <SubmitButton variant={danger ? "danger" : "primary"} inline>Ya, lanjutkan</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="h-10 rounded-md border border-ink-200 px-3 text-sm font-medium hover:bg-ink-100 print:hidden">Cetak</button>;
}

export function GeoButtonForm({ action, children }: { action: Action; children?: React.ReactNode }) {
  // Form absensi: GPS hanya diambil saat tombol ditekan, dan hanya jika pengguna mengizinkan.
  const [state, act] = useFormState(action, {});
  const [geo, setGeo] = useState<{ lat: string; lng: string } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  function ambil() {
    if (!navigator.geolocation) { setGeoMsg("Perangkat tidak mendukung GPS."); return; }
    setGeoMsg("Mengambil lokasi…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: String(p.coords.latitude), lng: String(p.coords.longitude) }); setGeoMsg("Lokasi tercatat."); },
      () => setGeoMsg("Lokasi tidak diizinkan. Absen tetap bisa dikirim tanpa lokasi."),
      { enableHighAccuracy: true, timeout: 10000 });
  }
  return (
    <form action={act} className="space-y-3">
      <Notice state={state} />
      <input type="hidden" name="lat" value={geo?.lat ?? ""} /><input type="hidden" name="lng" value={geo?.lng ?? ""} />
      {children}
      <button type="button" onClick={ambil} className="h-11 w-full rounded-md border border-ink-200 font-medium">Catat lokasi saya (opsional)</button>
      {geoMsg && <p className="text-sm text-ink-600">{geoMsg}</p>}
      <SubmitButton>Absen masuk</SubmitButton>
    </form>
  );
}
