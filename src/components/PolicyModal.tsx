import React, { useEffect, useState } from 'react';
import { X, Truck, CreditCard, RotateCcw, ShieldCheck, AlertCircle, Mail, Phone, Lock } from 'lucide-react';
import { motion } from 'motion/react';

export type PolicySection = 'livrare-plata' | 'retur' | 'confidentialitate';

interface PolicyModalProps {
  initialSection: PolicySection;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ initialSection, onClose }) => {
  const [activeSection, setActiveSection] = useState<PolicySection>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#141413]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] bg-[#F6F4F0] text-[#141413] rounded-3xl border border-[#141413]/15 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-8 pt-6 pb-4 bg-[#ECEAE4] border-b border-[#141413]/10 space-y-4 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D91C24] block">
                PIT YES Fashion
              </span>
              <h2
                id="policy-modal-title"
                className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] mt-0.5"
              >
                Informații Utile
              </h2>
              <p className="text-xs sm:text-sm text-[#575551] mt-1">
                Tot ce trebuie să știi despre livrare, plată, returnarea produselor și protecția
                datelor.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Închide Informații Utile"
              className="w-9 h-9 rounded-full bg-[#E0DDD5] hover:bg-[#141413] text-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Section Switcher Tabs */}
          <div
            className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#E0DDD5] w-full sm:w-auto sm:inline-flex"
            role="tablist"
            aria-label="Secțiuni informații utile"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'livrare-plata'}
              onClick={() => setActiveSection('livrare-plata')}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-initial ${
                activeSection === 'livrare-plata'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#575551] hover:text-[#141413]'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Livrare și Plată</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'retur'}
              onClick={() => setActiveSection('retur')}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-initial ${
                activeSection === 'retur'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#575551] hover:text-[#141413]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Politica de Retur</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'confidentialitate'}
              onClick={() => setActiveSection('confidentialitate')}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-initial ${
                activeSection === 'confidentialitate'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#575551] hover:text-[#141413]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Politică de Confidențialitate</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 sm:px-8 py-6 overflow-y-auto space-y-6 text-sm leading-relaxed text-[#2C2B29]">
          {activeSection === 'livrare-plata' && (
            <>
              {/* Livrare */}
              <section className="space-y-3" aria-labelledby="policy-livrare-heading">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </span>
                  <h3
                    id="policy-livrare-heading"
                    className="font-serif text-xl sm:text-2xl font-bold text-[#141413]"
                  >
                    Livrare
                  </h3>
                </div>

                <p>
                  Livrarea produselor achiziționate de pe site-ul nostru se face prin intermediul
                  firmelor de curierat rapid (ex. Sameday), în condiții de siguranță, pe întreg
                  teritoriul României. Excepție fac zonele unde accesul terestru este limitat.
                  Pentru aceste zone, pot exista costuri suplimentare sau necesitatea ridicării din
                  depozitul curierului.
                </p>

                <ul className="space-y-2.5 pl-1">
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Nu există comandă minimă.</strong>
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Livrare gratuită:</strong> Condițiile și pragul valoric pentru a
                      beneficia de livrare gratuită sunt menționate clar pe site (în coșul de
                      cumpărături sau pe prima pagină, în funcție de campaniile active).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      Pentru comenzile care nu se încadrează în condițiile de livrare gratuită, se
                      percepe o taxă de livrare standard, afișată în momentul finalizării comenzii.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      Comenzile foarte voluminoase pot să nu beneficieze de transport gratuit, acest
                      aspect fiindu-vă comunicat telefonic de un operator după plasarea comenzii.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      Promoțiile, cupoanele sau voucherele nu se cumulează. Dacă se suprapun două
                      oferte, puteți beneficia doar de una dintre ele.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Termenul de livrare:</strong> Este de 3–5 zile lucrătoare. În
                      perioada sărbătorilor sau a campaniilor de reduceri, termenul de livrare se
                      poate prelungi cu maxim 4 zile lucrătoare.
                    </span>
                  </li>
                </ul>
              </section>

              <hr className="border-[#141413]/10" />

              {/* Modalități de Plată */}
              <section className="space-y-3" aria-labelledby="policy-plata-heading">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </span>
                  <h3
                    id="policy-plata-heading"
                    className="font-serif text-xl sm:text-2xl font-bold text-[#141413]"
                  >
                    Modalități de Plată
                  </h3>
                </div>

                <p>Valoarea comenzii poate fi achitată astfel:</p>

                <ul className="space-y-2.5 pl-1">
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                    <span>
                      <strong>Ramburs (numerar)</strong> la curier, la primirea coletului.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                    <span>
                      <strong>Ordin de Plată (OP) în avans</strong>, în baza unei facturi proforme.
                      Vă rugăm să nu efectuați plata înaintea primirii facturii proforme pe email.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                    <span>
                      <strong>Plată Online cu Cardul</strong> prin intermediul platformei
                      securizate.
                    </span>
                  </li>
                </ul>

                <div className="p-4 rounded-2xl bg-[#ECEAE4] border border-[#141413]/10 space-y-1.5">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#141413]">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Procesarea plăților online</span>
                  </p>
                  <p className="text-xs sm:text-sm text-[#43413E]">
                    Pentru a vă oferi opțiunea plății online, folosim procesatorul de plăți{' '}
                    <strong>Stripe</strong>. Atunci când optați pentru plata online cu cardul,
                    datele dumneavoastră (numărul cardului, data expirării etc.) sunt introduse
                    direct în formularul securizat al procesatorului.{' '}
                    <strong>PIT YES Fashion nu stochează datele cardului dumneavoastră.</strong>
                  </p>
                </div>

                <p className="text-xs text-[#575551] italic pt-1">
                  * PIT YES Fashion nu își asumă răspunderea pentru întârzieri sau anulări ale
                  livrărilor cauzate de forță majoră, probleme logistice ale curierului, condiții
                  meteo extreme etc., conform legislației în vigoare.
                </p>
              </section>
            </>
          )}

          {activeSection === 'retur' && (
            <>
              {/* Politica de Retur */}
              <section className="space-y-3.5" aria-labelledby="policy-retur-heading">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4" />
                  </span>
                  <h3
                    id="policy-retur-heading"
                    className="font-serif text-xl sm:text-2xl font-bold text-[#141413]"
                  >
                    Politica de Retur
                  </h3>
                </div>

                <p>
                  Conform legislației, returul produselor se poate face în maxim{' '}
                  <strong>15 zile calendaristice</strong> de la primirea lor.
                </p>

                <ul className="space-y-3 pl-1">
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Costul returului:</strong> Este suportat de către client. PIT YES
                      Fashion suportă costul de retur numai în cazul în care s-a expediat un produs
                      greșit sau defect din vina echipei noastre.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Procedura de retur:</strong> Vă rugăm să ne informați în prealabil la
                      adresa de email{' '}
                      <a
                        href="mailto:miklosalexa96@gmail.com"
                        className="font-semibold text-[#141413] underline underline-offset-2 hover:text-[#D91C24]"
                      >
                        miklosalexa96@gmail.com
                      </a>{' '}
                      sau la telefon{' '}
                      <a
                        href="tel:0749297331"
                        className="font-mono font-semibold text-[#141413] underline underline-offset-2 hover:text-[#D91C24]"
                      >
                        0749297331
                      </a>
                      . Specificați intenția de retur, contul bancar (IBAN) și numele titularului
                      pentru restituirea sumei.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      Banii vor fi restituiți în cont în maxim{' '}
                      <strong>15 zile lucrătoare</strong> de la recepționarea și verificarea
                      coletului retur.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Important:</strong> Produsul/produsele trimise retur trebuie să fie în
                      starea în care au fost expediate, fără urme de folosire, și în ambalajul
                      original. Seturile de produse trebuie să fie complete. În caz contrar, ne
                      rezervăm dreptul de a refuza returul sau de a reține o sumă pentru diminuarea
                      valorii produsului.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                    <span>
                      <strong>Produse personalizate:</strong> În cazul produselor personalizate la
                      cererea clientului, nu se poate realiza returul, ținând cont de caracterul lor
                      unic. Returul acestora este acceptat doar în situația constatării unor vicii
                      clare de fabricație.
                    </span>
                  </li>
                </ul>

                {/* Contact Quick Strip for Returns */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="mailto:miklosalexa96@gmail.com"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#141413]/15 text-xs font-semibold text-[#141413] hover:border-[#141413] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D91C24]" />
                    <span>miklosalexa96@gmail.com</span>
                  </a>
                  <a
                    href="tel:0749297331"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#141413]/15 text-xs font-mono font-semibold text-[#141413] hover:border-[#141413] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#D91C24]" />
                    <span>0749 297 331</span>
                  </a>
                </div>
              </section>

              <hr className="border-[#141413]/10" />

              {/* Colet Refuzat / Neridicat */}
              <section
                className="p-4 sm:p-5 rounded-2xl bg-[#ECEAE4] border border-[#141413]/12 space-y-2"
                aria-labelledby="policy-refuz-heading"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0" />
                  <h4
                    id="policy-refuz-heading"
                    className="font-serif text-lg font-bold text-[#141413]"
                  >
                    Ce se întâmplă dacă refuzi sau nu ridici un colet?
                  </h4>
                </div>
                <p className="text-xs sm:text-sm text-[#43413E]">
                  În cazul în care o comandă este refuzată sau neridicată de la curier, la o
                  comandă viitoare ne rezervăm dreptul de a solicita plata în avans (prin OP sau
                  card online), care să acopere atât comanda nouă, cât și taxa de transport
                  tur-retur pentru coletul refuzat anterior.
                </p>
              </section>
            </>
          )}

          {activeSection === 'confidentialitate' && (
            <>
              {/* Politică de Confidențialitate (GDPR) */}
              <section className="space-y-4" aria-labelledby="policy-privacy-heading">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </span>
                  <h3
                    id="policy-privacy-heading"
                    className="font-serif text-xl sm:text-2xl font-bold text-[#141413]"
                  >
                    Politică de Confidențialitate
                  </h3>
                </div>

                <p>
                  Respectăm confidențialitatea datelor dumneavoastră cu caracter personal și ne
                  angajăm să le protejăm în conformitate cu{' '}
                  <strong>Regulamentul (UE) 2016/679 (GDPR)</strong> și legislația națională în
                  vigoare.
                </p>

                {/* Operatorul de date */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#ECEAE4] border border-[#141413]/10 space-y-2">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    1. Cine prelucrează datele dumneavoastră (Operatorul)
                  </h4>
                  <p className="text-xs sm:text-sm text-[#43413E]">
                    Operatorul de date cu caracter personal este{' '}
                    <strong>PIT YES FASHION S.R.L.</strong>, înregistrată la Registrul Comerțului cu
                    nr. <span className="font-mono font-semibold">J2024000233303</span>, CIF{' '}
                    <span className="font-mono font-semibold">RO49717599</span>, cu sediul în{' '}
                    <strong>STR. ARDEALULUI, NR. 10, MUN. SATU MARE, SATU MARE</strong>.
                  </p>
                </div>

                {/* Ce date colectăm */}
                <div className="space-y-2">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    2. Ce date cu caracter personal colectăm
                  </h4>
                  <ul className="space-y-2 pl-1">
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Date de identificare și contact:</strong> nume, prenume, adresă de
                        email, număr de telefon.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Date de livrare și facturare:</strong> adresa completă de livrare,
                        localitatea, județul, codul poștal și eventuale date ale persoanei juridice.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Date privind comenzile și retururile:</strong> produsele comandate,
                        mărimile selectate, istoricul comenzilor și, în cazul returului, contul
                        bancar (IBAN) și numele titularului pentru restituirea sumelor.
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Scopul și temeiul */}
                <div className="space-y-2">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    3. Scopul și temeiul legal al prelucrării
                  </h4>
                  <ul className="space-y-2 pl-1">
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        <strong>Executarea contractului:</strong> preluarea, validarea, expedierea
                        comenzilor, informarea cu privire la statusul comenzii și gestionarea
                        eventualelor retururi.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        <strong>Obligații legale:</strong> emiterea și arhivarea facturilor fiscale
                        și îndeplinirea obligațiilor financiar-contabile prevăzute de lege.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        <strong>Interes legitim și consimțământ:</strong> răspunsul la solicitările
                        de suport, prevenirea fraudelor și funcționarea în siguranță a magazinului
                        online.
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Destinatari & Plăți */}
                <div className="space-y-2">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    4. Cui transmitem datele dumneavoastră
                  </h4>
                  <p>
                    Nu vindem și nu închiriem datele dumneavoastră personale către terți. Datele pot
                    fi transmise exclusiv partenerilor necesari onorării comenzilor:
                  </p>
                  <ul className="space-y-2 pl-1">
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Firme de curierat rapid</strong> (ex. Sameday), strict pentru
                        livrarea coletului.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Procesatorul de plăți Stripe</strong>, pentru plățile online cu
                        cardul. <strong>PIT YES FASHION S.R.L.</strong> nu colectează și nu
                        stochează datele cardului dumneavoastră bancar.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D91C24] mt-2 shrink-0" />
                      <span>
                        <strong>Furnizori de servicii IT, găzduire și contabilitate</strong>, precum
                        și autorități publice atunci când există o obligație legală.
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Durata stocării */}
                <div className="space-y-1.5">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    5. Durata păstrării datelor
                  </h4>
                  <p>
                    Păstrăm datele personale pe perioada necesară onorării comenzilor și gestionării
                    contului de client, iar documentele financiar-contabile (facturi, chitanțe) sunt
                    arhivate conform termenelor impuse de legislația fiscală din România.
                  </p>
                </div>

                {/* Drepturile GDPR */}
                <div className="space-y-2">
                  <h4 className="font-serif text-base font-bold text-[#141413]">
                    6. Drepturile dumneavoastră (GDPR)
                  </h4>
                  <p>Conform Regulamentului (UE) 2016/679, beneficiați de următoarele drepturi:</p>
                  <ul className="space-y-1.5 pl-1">
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>Dreptul de acces la datele personale prelucrate și de rectificare;</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        Dreptul la ștergerea datelor („dreptul de a fi uitat”), în limitele legii;
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        Dreptul la restricționarea prelucrării, portabilitatea datelor și opoziție;
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#141413] mt-2 shrink-0" />
                      <span>
                        Dreptul de a depune o plângere la{' '}
                        <strong>
                          Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter
                          Personal (ANSPDCP)
                        </strong>
                        .
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Contact Protecția Datelor */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#ECEAE4] border border-[#141413]/12 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <h4 className="font-serif text-base font-bold text-[#141413]">
                      7. Solicitări privind protecția datelor
                    </h4>
                  </div>
                  <p className="text-xs sm:text-sm text-[#43413E]">
                    Pentru exercitarea oricăruia dintre drepturile de mai sus sau pentru întrebări
                    privind protecția datelor personale, ne puteți contacta direct:
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    <a
                      href="mailto:miklosalexa96@gmail.com"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#141413]/15 text-xs font-semibold text-[#141413] hover:border-[#141413] transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#D91C24]" />
                      <span>miklosalexa96@gmail.com</span>
                    </a>
                    <a
                      href="tel:0749297331"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#141413]/15 text-xs font-mono font-semibold text-[#141413] hover:border-[#141413] transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#D91C24]" />
                      <span>0749297331</span>
                    </a>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Footer Close Button */}
        <div className="px-5 sm:px-8 py-4 bg-[#ECEAE4] border-t border-[#141413]/10 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Am Înțeles
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
