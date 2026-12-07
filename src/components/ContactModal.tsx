import React, { useEffect, useState } from 'react';
import {
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  Clock,
  Copy,
  Check,
  FileText,
  Truck,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PolicySection } from './PolicyModal';

interface ContactModalProps {
  onClose: () => void;
  onOpenPolicy: (section: PolicySection) => void;
}

const COMPANY_DETAILS = {
  name: 'PIT YES FASHION S.R.L.',
  regCom: 'J2024000233303',
  cif: 'RO49717599',
  address: 'STR. ARDEALULUI, NR. 10, MUN. SATU MARE, SATU MARE',
  email: 'miklosalexa96@gmail.com',
  phone: '0749297331',
  schedule: 'Luni – Vineri: 09:00 – 18:00',
};

export const ContactModal: React.FC<ContactModalProps> = ({ onClose, onOpenPolicy }) => {
  const [copiedField, setCopiedField] = useState<'company' | 'email' | 'phone' | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleCopy = async (text: string, field: 'company' | 'email' | 'phone') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const fullCompanySummary = [
    `Furnizor: ${COMPANY_DETAILS.name}`,
    `Reg. com.: ${COMPANY_DETAILS.regCom}`,
    `CIF: ${COMPANY_DETAILS.cif}`,
    `Adresa: ${COMPANY_DETAILS.address}`,
    `Email: ${COMPANY_DETAILS.email}`,
    `Telefon: ${COMPANY_DETAILS.phone}`,
  ].join('\n');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#141413]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-page-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] bg-[#F6F4F0] text-[#141413] rounded-3xl border border-[#141413]/15 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-8 pt-6 pb-5 bg-[#ECEAE4] border-b border-[#141413]/10 flex items-start justify-between gap-4 shrink-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D91C24] block">
              PIT YES Fashion
            </span>
            <h2
              id="contact-page-title"
              className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] mt-0.5"
            >
              Contact & Date Firmă
            </h2>
            <p className="text-xs sm:text-sm text-[#575551] mt-1">
              Suntem aici pentru întrebări legate de mărimi, comenzi, livrare sau retur.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Închide pagina de contact"
            className="w-9 h-9 rounded-full bg-[#E0DDD5] hover:bg-[#141413] text-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-8 py-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Card: Direct Contact */}
            <section
              aria-labelledby="contact-direct-heading"
              className="p-5 sm:p-6 rounded-2xl bg-white border border-[#141413]/12 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <div>
                    <h3
                      id="contact-direct-heading"
                      className="font-serif text-xl font-bold text-[#141413]"
                    >
                      Relații Clienți
                    </h3>
                    <p className="text-xs text-[#575551]">Comenzi, mărimi & asistență rapidă</p>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  {/* Phone */}
                  <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#575551] block">
                        Telefon
                      </span>
                      <a
                        href={`tel:${COMPANY_DETAILS.phone}`}
                        className="font-mono text-base font-bold text-[#141413] hover:text-[#D91C24] transition-colors"
                      >
                        {COMPANY_DETAILS.phone}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(COMPANY_DETAILS.phone, 'phone')}
                      aria-label="Copiază numărul de telefon"
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#141413]/15 hover:border-[#141413] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedField === 'phone' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Copiat</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiază</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Email */}
                  <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#575551] block">
                        Email
                      </span>
                      <a
                        href={`mailto:${COMPANY_DETAILS.email}`}
                        className="text-sm font-semibold text-[#141413] hover:text-[#D91C24] transition-colors break-all"
                      >
                        {COMPANY_DETAILS.email}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(COMPANY_DETAILS.email, 'email')}
                      aria-label="Copiază adresa de email"
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#141413]/15 hover:border-[#141413] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedField === 'email' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Copiat</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiază</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Schedule */}
                  <div className="p-3.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/10 flex items-center gap-3">
                    <Clock className="w-4 h-4 text-[#D91C24] shrink-0" />
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#575551] block">
                        Program
                      </span>
                      <span className="text-sm font-medium text-[#141413]">
                        {COMPANY_DETAILS.schedule}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <a
                  href={`tel:${COMPANY_DETAILS.phone}`}
                  className="px-4 py-2.5 rounded-full bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Sună Acum</span>
                </a>
                <a
                  href={`mailto:${COMPANY_DETAILS.email}`}
                  className="px-4 py-2.5 rounded-full bg-[#ECEAE4] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/15 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Trimite Email</span>
                </a>
              </div>
            </section>

            {/* Right Card: Official Company Details */}
            <section
              aria-labelledby="contact-company-heading"
              className="p-5 sm:p-6 rounded-2xl bg-white border border-[#141413]/12 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div>
                    <h3
                      id="contact-company-heading"
                      className="font-serif text-xl font-bold text-[#141413]"
                    >
                      Datele Firmei
                    </h3>
                    <p className="text-xs text-[#575551]">Date de identificare furnizor</p>
                  </div>
                </div>

                <dl className="divide-y divide-[#141413]/10 text-sm">
                  <div className="py-3 flex flex-col gap-0.5">
                    <dt className="text-[10px] font-mono uppercase tracking-wider text-[#575551]">
                      Furnizor / Denumire
                    </dt>
                    <dd className="text-base font-bold text-[#141413] tracking-tight">
                      {COMPANY_DETAILS.name}
                    </dd>
                  </div>

                  <div className="py-3 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[10px] font-mono uppercase tracking-wider text-[#575551]">
                        Reg. com.
                      </dt>
                      <dd className="font-mono font-semibold text-[#141413] mt-0.5">
                        {COMPANY_DETAILS.regCom}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-mono uppercase tracking-wider text-[#575551]">
                        CIF
                      </dt>
                      <dd className="font-mono font-semibold text-[#141413] mt-0.5">
                        {COMPANY_DETAILS.cif}
                      </dd>
                    </div>
                  </div>

                  <div className="py-3 flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#D91C24] mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-[10px] font-mono uppercase tracking-wider text-[#575551]">
                        Adresă Sediu
                      </dt>
                      <dd className="text-sm font-medium text-[#141413] mt-0.5 leading-snug">
                        {COMPANY_DETAILS.address}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(fullCompanySummary, 'company')}
                className="w-full px-4 py-2.5 rounded-full bg-[#ECEAE4] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/15 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copiedField === 'company' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Datele Firmei au fost Copiate</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    <span>Copiază Datele Firmei</span>
                  </>
                )}
              </button>
            </section>
          </div>

          {/* Quick links to Policies */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#ECEAE4] border border-[#141413]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#43413E]">
              Informații utile și documente legale:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenPolicy('livrare-plata')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#141413]/12 hover:border-[#141413] text-xs text-[#141413] transition-colors cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5 text-[#D91C24]" />
                <span>Livrare și Plată</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPolicy('retur')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#141413]/12 hover:border-[#141413] text-xs text-[#141413] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D91C24]" />
                <span>Politica de Retur</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPolicy('confidentialitate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#141413]/12 hover:border-[#141413] text-xs text-[#141413] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D91C24]" />
                <span>Politică de Confidențialitate</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer Close Button */}
        <div className="px-5 sm:px-8 py-4 bg-[#ECEAE4] border-t border-[#141413]/10 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Înapoi la Colecție
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
