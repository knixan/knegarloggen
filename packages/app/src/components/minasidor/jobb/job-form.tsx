"use client";
import Image from "next/image";
import * as React from "react";
import { toast } from "sonner";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldErrors,
  type Resolver,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  Trash2,
  Package,
  Tag,
  Hash,
  Store,
  Layers2,
  Receipt,
  StickyNote,
  MapPin,
  Calendar,
  Van,
  Clock,
  ClipboardList,
  CheckCircle2,
  CreditCard,
  NotebookPen,
  TriangleAlert,
  Wrench,
  User,
  UserPlus,
  Search,
  X as XIcon,
  Percent,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";

import {
  jobSchema,
  type JobInput,
  beräknaSummering,
  type Customer,
} from "../../../lib/job-schema";
import { useUploadThing } from "../../../lib/uploadthing-client";
import { cn } from "../../../lib/utils";
import { brand } from "../../../brand";
import { ImagePlus, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";

import { Button } from "@knegarloggen/ui/button";
import { Input } from "@knegarloggen/ui/input";
import { Label } from "@knegarloggen/ui/label";
import { Textarea } from "@knegarloggen/ui/textarea";
import { Checkbox } from "@knegarloggen/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@knegarloggen/ui/card";
import { Separator } from "@knegarloggen/ui/separator";

interface Props {
  onSubmit: (data: JobInput, bilder: { url: string; key: string }[]) => void;
  defaultValues?: Partial<JobInput>;
  submitLabel?: string;
  isPending?: boolean;
  customers?: Customer[];
  /**
   * "ny" visar bara det som behövs när jobbet läggs upp (kund, planering,
   * status). Resten fylls på under jobbets gång – eller direkt via
   * "Fyll i material, tid och pris nu".
   */
  lage?: "ny" | "redigera";
}

const idag = () => new Date().toISOString().slice(0, 10);

const tomDefaults: JobInput = {
  customerId: undefined,
  artiklar: [],
  resor: [],
  arbetstider: [],
  ovrigaKostnader: [],
  timpris: 0,
  milersattning: 0,
  skatteavdrag: false,
  pagaende: false,
  utfort: false,
  fakturerat: false,
  betalt: false,
  anteckningar: "",
  utfortArbete: "",
  planeratArbete: "",
  bilder: [],
  fastPris: undefined,
};

// ------------------------------------------------------------
// Grupper – i den ordning ett jobb brukar fyllas i
// ------------------------------------------------------------

type GruppId = "kund" | "material" | "tid" | "utfort" | "pris";

const GRUPPER: { id: GruppId; titel: string; ikon: LucideIcon }[] = [
  { id: "kund", titel: "Kund & planering", ikon: User },
  { id: "material", titel: "Material", ikon: Package },
  { id: "tid", titel: "Tid & resor", ikon: Clock },
  { id: "utfort", titel: "Utfört", ikon: Wrench },
  { id: "pris", titel: "Pris & faktura", ikon: Receipt },
];

/** Vilken grupp ett fält ligger i – används för att visa var felen finns. */
const FALT_TILL_GRUPP: Record<keyof JobInput, GruppId> = {
  customerId: "kund",
  planeratArbete: "kund",
  bilder: "kund",
  artiklar: "material",
  ovrigaKostnader: "material",
  arbetstider: "tid",
  resor: "tid",
  utfortArbete: "utfort",
  anteckningar: "utfort",
  timpris: "pris",
  milersattning: "pris",
  fastPris: "pris",
  pagaende: "pris",
  utfort: "pris",
  skatteavdrag: "pris",
  fakturerat: "pris",
  betalt: "pris",
};

const ALLA_OPPNA: Record<GruppId, boolean> = {
  kund: true,
  material: true,
  tid: true,
  utfort: true,
  pris: true,
};

/** Navbaren (4rem) + snabblänksraden – så långt ner räknas en grupp som "aktiv". */
const AKTIV_GRANS_PX = 150;

const gruppElementId = (id: GruppId) => `grupp-${id}`;

function grupperMedFel(fel: FieldErrors<JobInput>): GruppId[] {
  const grupper = new Set(
    Object.keys(fel).map((falt) => FALT_TILL_GRUPP[falt as keyof JobInput]),
  );
  return GRUPPER.map((g) => g.id).filter((id) => grupper.has(id));
}

const kr = (belopp: number) =>
  belopp.toLocaleString("sv-SE", {
    style: "currency",
    currency: "SEK",
    maximumFractionDigits: 0,
  });

const antal = (n: number, en: string, flera: string) =>
  `${n} ${n === 1 ? en : flera}`;

export default function JobForm({
  onSubmit,
  defaultValues,
  submitLabel = "Spara jobb",
  isPending = false,
  customers = [],
  lage = "redigera",
}: Props) {
  const form = useForm<JobInput>({
    resolver: zodResolver(jobSchema) as Resolver<JobInput>,
    defaultValues: { ...tomDefaults, ...defaultValues },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = form;

  const artiklar = useFieldArray({ control, name: "artiklar" });
  const resor = useFieldArray({ control, name: "resor" });
  const arbetstider = useFieldArray({ control, name: "arbetstider" });
  const ovrigaKostnader = useFieldArray({ control, name: "ovrigaKostnader" });

  const live = useWatch({ control }) as Partial<JobInput>;
  const summering = beräknaSummering({ ...tomDefaults, ...live } as JobInput);
  const avdragTyp = brand.skatteavdrag?.typ;

  // Uppdelning och navigering
  const [visaAllt, setVisaAllt] = useState(lage === "redigera");
  const [oppna, setOppna] = useState<Record<GruppId, boolean>>(ALLA_OPPNA);
  const [aktivGrupp, setAktivGrupp] = useState<GruppId>("kund");
  const flikradRef = useRef<HTMLDivElement>(null);
  const felGrupper = new Set(grupperMedFel(errors));

  // Markera den grupp man har scrollat till i snabblänksraden.
  useEffect(() => {
    if (!visaAllt) return;
    function uppdatera() {
      const langstNer =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      let aktiv: GruppId = GRUPPER[0].id;
      for (const g of GRUPPER) {
        const el = document.getElementById(gruppElementId(g.id));
        if (el && el.getBoundingClientRect().top <= AKTIV_GRANS_PX) {
          aktiv = g.id;
        }
      }
      setAktivGrupp(langstNer ? GRUPPER[GRUPPER.length - 1].id : aktiv);
    }
    uppdatera();
    window.addEventListener("scroll", uppdatera, { passive: true });
    return () => window.removeEventListener("scroll", uppdatera);
  }, [visaAllt]);

  // På mobilen får inte alla snabblänkar plats – håll den aktiva i bild.
  useEffect(() => {
    const rad = flikradRef.current;
    const lank = rad?.querySelector<HTMLElement>(
      `[data-grupp="${aktivGrupp}"]`,
    );
    if (!rad || !lank) return;
    const vanster = lank.offsetLeft - rad.offsetLeft;
    if (
      vanster < rad.scrollLeft ||
      vanster + lank.offsetWidth > rad.scrollLeft + rad.clientWidth
    ) {
      rad.scrollTo({ left: vanster - 16, behavior: "smooth" });
    }
  }, [aktivGrupp]);

  function gaTillGrupp(id: GruppId) {
    setOppna((prev) => ({ ...prev, [id]: true }));
    requestAnimationFrame(() =>
      document
        .getElementById(gruppElementId(id))
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  function vidFel(fel: FieldErrors<JobInput>) {
    const grupper = grupperMedFel(fel);
    if (grupper.length === 0) return;
    setVisaAllt(true);
    setOppna((prev) => ({
      ...prev,
      ...Object.fromEntries(grupper.map((id) => [id, true])),
    }));
    const meddelande = Object.values(fel).find(
      (f) => typeof f?.message === "string",
    )?.message;
    const titlar = GRUPPER.filter((g) => grupper.includes(g.id)).map(
      (g) => g.titel,
    );
    toast.error(meddelande ?? `Kontrollera fälten under: ${titlar.join(", ")}`);
    gaTillGrupp(grupper[0]);
  }

  // Kundväljare
  const [kundSok, setKundSok] = useState("");
  const [kundFokus, setKundFokus] = useState(false);
  const kundSokRef = useRef<HTMLInputElement>(null);
  const valdCustomerId = live.customerId;
  const valdKund = customers.find((c) => c.id === valdCustomerId) ?? null;

  const filtradeKunder = kundSok.trim()
    ? customers.filter((c) => {
        const q = kundSok.toLowerCase();
        return (
          c.namn.toLowerCase().includes(q) ||
          (c.foretagsnamn ?? "").toLowerCase().includes(q) ||
          (c.telefon ?? "").includes(q) ||
          (c.epost ?? "").toLowerCase().includes(q)
        );
      })
    : customers;

  // Bilder
  const [bilder, setBilder] = useState<{ url: string; key: string }[]>(
    defaultValues?.bilder ?? [],
  );
  const [laddarUpp, setLaddarUpp] = useState(false);
  const [valdBild, setValdBild] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { startUpload } = useUploadThing("jobbBilder");

  async function hanteraFiler(e: React.ChangeEvent<HTMLInputElement>) {
    const filer = Array.from(e.target.files ?? []);
    if (!filer.length) return;
    setLaddarUpp(true);
    try {
      const res = await startUpload(filer);
      if (res) {
        setBilder((prev) => [
          ...prev,
          ...res.map((bild) => ({ url: bild.ufsUrl, key: bild.key })),
        ]);
      }
    } catch {
      toast.error("Bilduppladdning misslyckades. Försök igen.");
    } finally {
      setLaddarUpp(false);
    }
  }

  // ------------------------------------------------------------
  // Sammanfattningar i gruppernas rubriker
  // ------------------------------------------------------------

  const kundNamn = valdKund
    ? valdKund.typ === "foretag" && valdKund.foretagsnamn
      ? valdKund.foretagsnamn
      : valdKund.namn
    : null;

  const statusText = live.utfort
    ? "Utfört"
    : live.pagaende
      ? "Pågående"
      : "Ej påbörjat";

  const antalArtiklar = live.artiklar?.length ?? 0;
  const antalOvriga = live.ovrigaKostnader?.length ?? 0;

  const sammanfattning: Record<GruppId, string> = {
    kund: kundNamn ?? "Ingen kund vald",
    material:
      antalArtiklar + antalOvriga === 0
        ? "Inget tillagt"
        : [
            antalArtiklar > 0 && antal(antalArtiklar, "artikel", "artiklar"),
            antalOvriga > 0 &&
              antal(antalOvriga, "övrig kostnad", "övriga kostnader"),
          ]
            .filter(Boolean)
            .join(" · "),
    tid:
      summering.totalTimmar === 0 && summering.totalStracka === 0
        ? "Inget tillagt"
        : `${summering.totalTimmar.toLocaleString("sv-SE")} h · ${summering.totalStracka.toLocaleString("sv-SE")} km`,
    utfort: live.utfortArbete?.trim() ? "Beskrivet" : "Inte beskrivet ännu",
    pris: [
      statusText,
      live.betalt ? "Betalt" : live.fakturerat ? "Fakturerat" : null,
    ]
      .filter(Boolean)
      .join(" · "),
  };

  const visaAvdrag = Boolean(avdragTyp && live.skatteavdrag);

  // ------------------------------------------------------------
  // Kort
  // ------------------------------------------------------------

  const kundKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5 text-muted-foreground" />
          Kund
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {valdKund ? (
          <div className="flex items-center justify-between rounded-md border bg-muted/30 px-4 py-3">
            <div className="space-y-0.5">
              <p className="font-medium text-sm">{kundNamn}</p>
              <p className="text-xs text-muted-foreground">
                {valdKund.typ === "foretag" && valdKund.kontaktperson
                  ? `${valdKund.kontaktperson} · `
                  : ""}
                {valdKund.telefon}
                {valdKund.telefon && valdKund.epost ? " · " : ""}
                {valdKund.epost}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setValue("customerId", undefined, { shouldDirty: true });
                setKundSok("");
              }}
            >
              <XIcon className="h-4 w-4 mr-1" />
              Byt kund
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => kundSokRef.current?.focus()}
              >
                <User className="h-4 w-4 mr-2" />
                Befintlig kund
              </Button>
              <a href="/mina-sidor/kunder/ny" target="_blank" rel="noreferrer">
                <Button type="button" variant="outline" size="sm">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Skapa ny kund
                </Button>
              </a>
            </div>
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={kundSokRef}
                  placeholder="Sök på namn, telefon eller e-post..."
                  value={kundSok}
                  onChange={(e) => setKundSok(e.target.value)}
                  onFocus={() => setKundFokus(true)}
                  onBlur={() => setTimeout(() => setKundFokus(false), 150)}
                  className="pl-9"
                />
              </div>
              {customers.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Inga kunder i kundregistret ännu.{" "}
                  <a
                    href="/mina-sidor/kunder/ny"
                    className="underline"
                    target="_blank"
                  >
                    Lägg till en kund
                  </a>
                  .
                </p>
              ) : (kundSok.trim() || kundFokus) &&
                filtradeKunder.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Inga kunder matchar sökningen.
                </p>
              ) : kundSok.trim() || kundFokus ? (
                <div className="rounded-md border divide-y max-h-60 overflow-y-auto">
                  {filtradeKunder.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors"
                      onClick={() => {
                        setValue("customerId", c.id, { shouldDirty: true });
                        setKundSok("");
                        setKundFokus(false);
                      }}
                    >
                      <p className="text-sm font-medium">
                        {c.typ === "foretag" && c.foretagsnamn
                          ? c.foretagsnamn
                          : c.namn}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {c.typ === "foretag" && c.kontaktperson
                          ? `${c.kontaktperson} · `
                          : ""}
                        {c.telefon}
                        {c.telefon && c.epost ? " · " : ""}
                        {c.epost}
                      </p>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );

  const planeraKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-muted-foreground" />
          Planera arbete & Bilder
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea
          rows={4}
          {...register("planeratArbete")}
          placeholder="Vad ska göras? T.ex. byta rör i kök, dra el till garage..."
        />
        <div className="space-y-2">
          <Label className="flex items-center gap-1.5">
            <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
            Bilder
          </Label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={hanteraFiler}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={laddarUpp}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="mr-1 h-4 w-4" />
            {laddarUpp ? "Laddar upp..." : "Lägg till bilder"}
          </Button>
          {bilder.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
              {bilder.map((bild) => (
                <div key={bild.key} className="relative group aspect-square">
                  <Image
                    src={bild.url}
                    alt="Jobbild"
                    fill
                    sizes="(max-width: 640px) 33vw, 200px"
                    className="object-cover rounded-md cursor-pointer"
                    onClick={() => setValdBild(bild.url)}
                  />
                  <button
                    type="button"
                    className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() =>
                      setBilder((prev) =>
                        prev.filter((b) => b.key !== bild.key),
                      )
                    }
                  >
                    <X className="h-3 w-3 text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const artiklarKort = (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5 text-muted-foreground" />
          Artiklar
        </CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            artiklar.append({
              namn: "",
              artikelnr: "",
              aterforsaljare: "",
              inkopspris: 0,
              pris: 0,
              antal: 1,
            })
          }
        >
          <Plus className="mr-1 h-4 w-4" /> Lägg till
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {artiklar.fields.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Material du köper in till jobbet.
          </p>
        ) : (
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
            <div className="col-span-2 flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" />
              Artikelnamn
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <Hash className="h-3.5 w-3.5" />
              Artikelnr
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <Store className="h-3.5 w-3.5" />
              Återförsäljare
            </div>
            <div className="col-span-1 flex items-center justify-center gap-1">
              <Layers2 className="h-3.5 w-3.5" />
              Antal
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" />
              Inköpspris
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" />
              Utpris (kr)
            </div>
            <div className="col-span-1" />
          </div>
        )}
        {artiklar.fields.map((field, i) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
            <div className="col-span-12 sm:col-span-2">
              <Input
                {...register(`artiklar.${i}.namn`)}
                placeholder="Artikelnamn"
              />
              {errors.artiklar?.[i]?.namn && (
                <p className="text-xs text-destructive mt-1">
                  {errors.artiklar[i]?.namn?.message}
                </p>
              )}
            </div>
            <div className="col-span-6 sm:col-span-2">
              <Input
                {...register(`artiklar.${i}.artikelnr`)}
                placeholder="Artikelnr"
                autoComplete="off"
              />
            </div>
            <div className="col-span-6 sm:col-span-2">
              <Input
                {...register(`artiklar.${i}.aterforsaljare`)}
                placeholder="Återförsäljare"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Input
                type="number"
                step="1"
                min="1"
                {...register(`artiklar.${i}.antal`, { valueAsNumber: true })}
                placeholder="Ant."
              />
            </div>
            <div className="col-span-4 sm:col-span-2">
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register(`artiklar.${i}.inkopspris`, {
                  valueAsNumber: true,
                })}
                placeholder="Inköpspris"
              />
            </div>
            <div className="col-span-5 sm:col-span-2">
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register(`artiklar.${i}.pris`, { valueAsNumber: true })}
                placeholder="Utpris kr"
              />
              {(live.artiklar?.[i]?.pris === 0 ||
                live.artiklar?.[i]?.pris === undefined) && (
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                  <TriangleAlert className="h-3 w-3" />
                  Utpris ej ifyllt
                </p>
              )}
            </div>
            <div className="col-span-1 flex justify-end">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => artiklar.remove(i)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const ovrigaKort = (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <StickyNote className="h-5 w-5 text-muted-foreground" />
          Övriga kostnader
        </CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => ovrigaKostnader.append({ beskrivning: "", pris: 0 })}
        >
          <Plus className="mr-1 h-4 w-4" /> Lägg till
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          T.ex. förbrukningsmaterial, hyrd utrustning, parkeringskostnad.
        </p>
        {ovrigaKostnader.fields.length > 0 && (
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
            <div className="col-span-9">Produkt / tjänst</div>
            <div className="col-span-2">Pris (kr)</div>
            <div className="col-span-1" />
          </div>
        )}
        {ovrigaKostnader.fields.map((field, i) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
            <div className="col-span-9">
              <Input
                {...register(`ovrigaKostnader.${i}.beskrivning`)}
                placeholder="T.ex. parkeringskostnad, hyrd utrustning..."
              />
            </div>
            <div className="col-span-2">
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register(`ovrigaKostnader.${i}.pris`, {
                  valueAsNumber: true,
                })}
                placeholder="0"
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => ovrigaKostnader.remove(i)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const arbetstidKort = (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-muted-foreground" />
          Arbetstid
        </CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => arbetstider.append({ datum: idag(), timmar: 0 })}
        >
          <Plus className="mr-1 h-4 w-4" />
          Lägg till pass
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {arbetstider.fields.length > 0 && (
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
            <div className="col-span-5 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Datum
            </div>
            <div className="col-span-6 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Antal timmar
            </div>
            <div className="col-span-1" />
          </div>
        )}
        {arbetstider.fields.map((field, i) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7 sm:col-span-5 space-y-1">
              <Label className="text-xs text-muted-foreground sm:hidden flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Datum
              </Label>
              <Input type="date" {...register(`arbetstider.${i}.datum`)} />
            </div>
            <div className="col-span-4 sm:col-span-6 space-y-1">
              <Label className="text-xs text-muted-foreground sm:hidden flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Timmar
              </Label>
              <Input
                type="number"
                step="0.25"
                min="0"
                {...register(`arbetstider.${i}.timmar`, {
                  valueAsNumber: true,
                })}
                placeholder="t.ex. 7.5"
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => arbetstider.remove(i)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const resorKort = (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Van className="h-5 w-5 text-muted-foreground" />
          Resor
        </CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => resor.append({ datum: idag(), stracka: 0 })}
        >
          <Plus className="mr-1 h-4 w-4" />
          Lägg till resa
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {resor.fields.length > 0 && (
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
            <div className="col-span-5 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Datum
            </div>
            <div className="col-span-6 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              Sträcka (km körd)
            </div>
            <div className="col-span-1" />
          </div>
        )}
        {resor.fields.map((field, i) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7 sm:col-span-5 space-y-1">
              <Label className="text-xs text-muted-foreground sm:hidden flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Datum
              </Label>
              <Input type="date" {...register(`resor.${i}.datum`)} />
            </div>
            <div className="col-span-4 sm:col-span-6 space-y-1">
              <Label className="text-xs text-muted-foreground sm:hidden flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                Sträcka (km)
              </Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                {...register(`resor.${i}.stracka`, { valueAsNumber: true })}
                placeholder="0"
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => resor.remove(i)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const utfortKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-muted-foreground" />
          Utfört arbete
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Textarea
          rows={4}
          {...register("utfortArbete")}
          placeholder="Beskriv vad som har gjorts i projektet..."
        />
      </CardContent>
    </Card>
  );

  const anteckningarKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <NotebookPen className="h-5 w-5 text-muted-foreground" />
          Övriga anteckningar
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Textarea
          rows={4}
          {...register("anteckningar")}
          placeholder="T.ex. tillval, garanti, kommande arbete..."
        />
      </CardContent>
    </Card>
  );

  const prissattningKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-muted-foreground" />
          Prissättning
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Används för att räkna ut kostnader för arbetstid och resor.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Timpris (kr/h)"
            icon={<Clock className="h-3.5 w-3.5" />}
          >
            <Input
              type="number"
              step="50"
              min="0"
              {...register("timpris", { valueAsNumber: true })}
              placeholder="t.ex. 950"
            />
          </Field>
          <Field
            label="Milersättning (kr/km)"
            icon={<Van className="h-3.5 w-3.5" />}
          >
            <Input
              type="number"
              step="0.5"
              min="0"
              {...register("milersattning", { valueAsNumber: true })}
              placeholder="t.ex. 25"
            />
          </Field>
        </div>
        <div className="border-t pt-4 space-y-3">
          <ToggleRow
            id="fast-pris"
            label="Fakturera fast pris (åsidosätter beräknad summa på fakturan)"
            checked={!!(live.fastPris !== undefined && live.fastPris !== null)}
            onChange={(v) => {
              if (v) {
                setValue("fastPris", 0, { shouldDirty: true });
              } else {
                setValue("fastPris", undefined, { shouldDirty: true });
              }
            }}
          />
          {live.fastPris !== undefined && live.fastPris !== null && (
            <Field
              label="Fast pris exkl. moms (kr)"
              icon={<Receipt className="h-3.5 w-3.5" />}
            >
              <Input
                type="number"
                step="100"
                min="0"
                {...register("fastPris", { valueAsNumber: true })}
                placeholder="t.ex. 15000"
              />
            </Field>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const statusKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-muted-foreground" />
          Status
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Välj aktuell status för jobbet.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <ToggleRow
          id="ej-paborjat"
          label="Ej påbörjat"
          checked={!(live.pagaende ?? false) && !(live.utfort ?? false)}
          onChange={() => {
            setValue("pagaende", false, { shouldDirty: true });
            setValue("utfort", false, { shouldDirty: true });
          }}
        />
        <ToggleRow
          id="pagaende"
          label="Pågående"
          checked={(live.pagaende ?? false) && !(live.utfort ?? false)}
          onChange={() => {
            setValue("pagaende", true, { shouldDirty: true });
            setValue("utfort", false, { shouldDirty: true });
          }}
        />
        <ToggleRow
          id="utfort"
          label="Jobb utfört och klart"
          checked={live.utfort ?? false}
          onChange={() => {
            setValue("utfort", true, { shouldDirty: true });
            setValue("pagaende", false, { shouldDirty: true });
          }}
        />
      </CardContent>
    </Card>
  );

  const fakturaKort = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-muted-foreground" />
          Faktura &amp; betalning
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Bockas av den som sköter fakturering och bokföring.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {avdragTyp && (
          <ToggleRow
            id="skatteavdrag"
            label={`${avdragTyp}-avdrag ska tillämpas`}
            checked={live.skatteavdrag ?? false}
            onChange={(v) => setValue("skatteavdrag", v, { shouldDirty: true })}
          />
        )}
        <ToggleRow
          id="fakturerat"
          label="Fakturerat"
          checked={live.fakturerat ?? false}
          onChange={(v) => setValue("fakturerat", v, { shouldDirty: true })}
        />
        <ToggleRow
          id="betalt"
          label="Betalt"
          checked={live.betalt ?? false}
          onChange={(v) => setValue("betalt", v, { shouldDirty: true })}
        />
        {errors.betalt?.message && (
          <p className="text-xs text-destructive">{errors.betalt.message}</p>
        )}
      </CardContent>
    </Card>
  );

  const summeringKort = (
    <Card className="border-primary/30">
      <CardContent className="pt-6 space-y-2 text-sm">
        {live.artiklar?.some((a) => !a.pris) && (
          <p className="text-xs text-amber-600 dark:text-amber-400 font-medium pb-1 flex items-center gap-1.5">
            <TriangleAlert className="h-3.5 w-3.5" />
            En eller flera artiklar saknar pris — totalsumman är inte komplett.
          </p>
        )}
        <SumRow
          label="Artiklar"
          icon={<Package className="h-3.5 w-3.5" />}
          value={kr(summering.artiklarSum)}
        />
        {summering.ovrigaSum > 0 && (
          <SumRow
            label="Övriga kostnader"
            icon={<StickyNote className="h-3.5 w-3.5" />}
            value={kr(summering.ovrigaSum)}
          />
        )}
        <SumRow
          label={`Arbetstid (${summering.totalTimmar} h × ${summering.timpris} kr/h)`}
          icon={<Clock className="h-3.5 w-3.5" />}
          value={kr(summering.arbetstidSum)}
        />
        <SumRow
          label={`Resor (${summering.totalStracka} km × ${summering.milersattning} kr/km)`}
          icon={<Van className="h-3.5 w-3.5" />}
          value={kr(summering.resorSum)}
        />
        <Separator />
        {summering.harFastPris && (
          <p className="text-xs text-muted-foreground">
            Beräknat på tid och material: {kr(summering.beraknatExklMoms)} –
            ersätts av det fasta priset.
          </p>
        )}
        <SumRow
          label={
            summering.harFastPris ? "Fast pris exkl. moms" : "Totalt exkl. moms"
          }
          icon={<Receipt className="h-3.5 w-3.5" />}
          value={kr(summering.totalExklMoms)}
        />
        <SumRow
          label="Moms 25 %"
          icon={<Percent className="h-3.5 w-3.5" />}
          value={kr(summering.moms)}
        />
        <SumRow
          label="Totalt inkl. moms"
          icon={<Receipt className="h-3.5 w-3.5" />}
          value={kr(summering.totalInklMoms)}
        />
        {visaAvdrag && (
          <>
            <SumRow
              label={`${avdragTyp}-avdrag (preliminärt)`}
              icon={<CheckCircle2 className="h-3.5 w-3.5" />}
              value={`−${kr(summering.avdrag)}`}
            />
            <Separator />
            <SumRow
              label="Att betala"
              icon={<Receipt className="h-3.5 w-3.5" />}
              value={kr(summering.attBetala)}
            />
          </>
        )}
      </CardContent>
    </Card>
  );

  const gruppInnehall: Record<GruppId, React.ReactNode> = {
    kund: (
      <>
        {kundKort}
        {planeraKort}
      </>
    ),
    material: (
      <>
        {artiklarKort}
        {ovrigaKort}
      </>
    ),
    tid: (
      <>
        {arbetstidKort}
        {resorKort}
      </>
    ),
    utfort: (
      <>
        {utfortKort}
        {anteckningarKort}
      </>
    ),
    pris: (
      <>
        {statusKort}
        {prissattningKort}
        {fakturaKort}
        {summeringKort}
      </>
    ),
  };

  return (
    <form
      onSubmit={handleSubmit((data) => onSubmit(data, bilder), vidFel)}
      className="space-y-6"
    >
      {visaAllt ? (
        <>
          {/* Snabblänkar – följer med när man scrollar */}
          <nav
            aria-label="Delar av jobbet"
            className="sticky top-16 z-40 -mx-4 border-b bg-background/95 px-4 py-2 backdrop-blur supports-backdrop-filter:bg-background/80"
          >
            <div
              ref={flikradRef}
              className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {GRUPPER.map((g) => {
                const aktiv = aktivGrupp === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    data-grupp={g.id}
                    aria-current={aktiv ? "true" : undefined}
                    onClick={() => gaTillGrupp(g.id)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                      aktiv
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:bg-muted",
                    )}
                  >
                    <g.ikon className="h-3.5 w-3.5" />
                    {g.titel}
                    {felGrupper.has(g.id) && <FelPrick />}
                  </button>
                );
              })}
            </div>
          </nav>

          {GRUPPER.map((g) => (
            <Grupp
              key={g.id}
              id={g.id}
              titel={g.titel}
              ikon={g.ikon}
              sammanfattning={sammanfattning[g.id]}
              harFel={felGrupper.has(g.id)}
              oppen={oppna[g.id]}
              onToggle={() =>
                setOppna((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
              }
            >
              {gruppInnehall[g.id]}
            </Grupp>
          ))}

          {/* Spara-rad – ligger ovanför mobilens flikrad */}
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur supports-backdrop-filter:bg-background/80 xl:bottom-0">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 text-sm">
                <p className="text-xs text-muted-foreground">
                  {visaAvdrag ? "Att betala" : "Totalt inkl. moms"}
                </p>
                <p className="font-semibold tabular-nums">
                  {kr(
                    visaAvdrag ? summering.attBetala : summering.totalInklMoms,
                  )}
                </p>
              </div>
              <Button type="submit" size="lg" disabled={isPending}>
                {isPending ? "Sparar..." : submitLabel}
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          {kundKort}
          {planeraKort}
          {statusKort}

          <div className="rounded-xl border border-dashed p-4 text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Material, arbetstid, resor och pris fyller du på under jobbets
              gång.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisaAllt(true)}
            >
              <Plus className="mr-1 h-4 w-4" />
              Fyll i material, tid och pris nu
            </Button>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending ? "Sparar..." : submitLabel}
            </Button>
          </div>
        </>
      )}

      {valdBild && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setValdBild(null)}
        >
          <div className="relative max-w-3xl w-full max-h-[90vh] aspect-auto">
            <button
              type="button"
              className="absolute -top-10 right-0 text-white"
              onClick={() => setValdBild(null)}
            >
              <X className="h-6 w-6" />
            </button>
            <Image
              src={valdBild}
              alt="Förstorad bild"
              width={1200}
              height={900}
              className="object-contain w-full h-full rounded-md"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </form>
  );
}

function Grupp({
  id,
  titel,
  ikon: Ikon,
  sammanfattning,
  harFel,
  oppen,
  onToggle,
  children,
}: {
  id: GruppId;
  titel: string;
  ikon: LucideIcon;
  sammanfattning: string;
  harFel: boolean;
  oppen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const innehallId = `${gruppElementId(id)}-innehall`;
  return (
    <section
      id={gruppElementId(id)}
      aria-labelledby={`${gruppElementId(id)}-rubrik`}
      className="scroll-mt-32 space-y-4"
    >
      <h2 id={`${gruppElementId(id)}-rubrik`}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={oppen}
          aria-controls={innehallId}
          className="flex w-full items-center gap-3 rounded-md py-1 text-left"
        >
          <Ikon className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-2 text-lg font-semibold">
              {titel}
              {harFel && <FelPrick />}
            </span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              {sammanfattning}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-5 w-5 shrink-0 text-muted-foreground transition-transform",
              oppen && "rotate-180",
            )}
          />
        </button>
      </h2>
      {/* hidden i stället för att ta bort – fälten ska finnas kvar i formuläret */}
      <div id={innehallId} hidden={!oppen} className="space-y-6">
        {children}
      </div>
    </section>
  );
}

function FelPrick() {
  return (
    <>
      <span
        aria-hidden
        className="h-2 w-2 shrink-0 rounded-full bg-destructive"
      />
      <span className="sr-only">(innehåller fel)</span>
    </>
  );
}

function Field({
  label,
  icon,
  error,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1.5">
        {icon && <span className="text-muted-foreground">{icon}</span>}
        {label}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(Boolean(v))}
      />
      <Label htmlFor={id} className="font-normal cursor-pointer">
        {label}
      </Label>
    </div>
  );
}

function SumRow({
  label,
  icon,
  value,
}: {
  label: string;
  icon?: React.ReactNode;
  value: string;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-muted-foreground flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <span className="tabular-nums font-medium">{value}</span>
    </div>
  );
}
