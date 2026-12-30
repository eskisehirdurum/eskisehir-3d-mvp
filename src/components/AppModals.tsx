import React, { useState } from 'react';
import { CheckCircle2, Layers, Video, X, Cpu, Camera, Building2 } from 'lucide-react';
import type { FacadeUnit, ProjectInfo } from '../data/eskisehirData';

interface LiveTourModalProps {
  project: ProjectInfo;
  unit: FacadeUnit;
  onClose: () => void;
}

export const LiveTourModal: React.FC<LiveTourModalProps> = ({ project, unit, onClose }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [slot, setSlot] = useState('Bugün · 16:30');
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#0f172a] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Video className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Satış Temsilcisiyle Canlı 3D Tur</h3>
              <p className="text-xs text-slate-400">
                {project.name} · {unit.floorLabel} No {unit.no}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h4 className="text-base font-bold text-white">Canlı Tur Talebiniz Alındı</h4>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              <strong>{project.developer}</strong> proje danışmanı <strong>{slot}</strong> için ortak 3D ekran paylaşım linkinizi SMS / WhatsApp ile iletecektir.
            </p>
            <button
              onClick={onClose}
              className="mt-5 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Haritaya Dön
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="mt-5 space-y-3"
          >
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Ad Soyad</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn. Emre Öztürk"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#090d16] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Telefon / WhatsApp</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="05XX XXX XX XX"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#090d16] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300">Tercih Edilen Saat</label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {['Bugün · 16:30', 'Yarın · 11:00', 'Yarın · 18:00'].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSlot(s)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                      slot === s
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-[#090d16] border-white/10 text-slate-400 hover:border-white/25'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="mt-2 w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/25 cursor-pointer"
            >
              Ortak 3D Gezinti Randevusu Oluştur
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const PipelineModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#0f172a] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center">
              <Layers className="w-4 h-4 text-violet-300" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">DWG / Revit / 3ds Max → 3D Eskişehir Pipeline</h3>
              <p className="text-xs text-slate-400">Müteahhit projelerinin platforma 48 saatte entegrasyonu</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div className="flex gap-3 p-3.5 rounded-xl bg-[#090d16] border border-white/10">
            <Building2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">1. Katman — Gerçek 3D Harita Binası (.GLB)</div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                Revit veya 3ds Max dış kabuk modeliniz Draco sıkıştırmalı hafif <code className="text-amber-300">.glb</code> olarak dışa aktarılır ve TKGM Ada/Parsel koordinatına birebir oturtulur. Haritadaki mor <strong>Yükle</strong> butonuyla bunu hemen test edebilirsiniz.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3.5 rounded-xl bg-[#090d16] border border-white/10">
            <Cpu className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">2. Katman — Corona / V-Ray Cephe & Kat Seçici</div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                Aynı kamera açısından alınan 1 gündüz + 1 akşam fotogerçekçi render ile kat/balkon poligonları eşleştirilir; daire bazlı stok, fiyat ve güneş simülasyonu saniyeler içinde açılır.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3.5 rounded-xl bg-[#090d16] border border-white/10">
            <Camera className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">3. Katman — 8K 360° İç Mekan + Kat İrtifası Drone</div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                3ds Max’ten eşyalı + boş teslim 360° panoramalar ve proje arsasında her kat kotundan (6m, 12m, 18m…) çekilen gerçek Eskişehir drone manzaraları birleştirilir.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs cursor-pointer"
        >
          Kapat
        </button>
      </div>
    </div>
  );
};
