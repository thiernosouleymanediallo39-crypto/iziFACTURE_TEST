"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NotionSearchIcon, NotionUsersIcon } from "@/components/ui/notion-icons";
import { useGlobalSearch } from "@/components/layout/search-context";
import {
  useMockStore,
  type ClientRecord,
  type ClientType,
} from "@/lib/mock-store";
import {
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import { cn } from "@/lib/utils";

interface ClientFormState {
  type: ClientType;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
}

const EMPTY_CLIENT_FORM: ClientFormState = {
  type: "individual",
  name: "",
  contactName: "",
  email: "",
  phone: "",
  address: "",
};

function MobileClientCard({
  client,
  invoiceCount,
  onOpen,
  onEdit,
  onDelete,
}: {
  client: ClientRecord;
  invoiceCount: number;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [tapCount, setTapCount] = useState(0);
  const [pressed, setPressed] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={() => {
        setTapCount((c) => c + 1);
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "relative cursor-pointer select-none rounded-xl border border-[#EAECEF] bg-white p-4 transition-all duration-150",
        pressed && "scale-[0.985] bg-[#FAFAFB]"
      )}
    >
      {tapCount > 0 && (
        <span
          key={tapCount}
          aria-hidden="true"
          style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold text-[#111827]">
            {client.name}
          </p>
          {client.contactName && (
            <p className="mt-0.5 truncate text-[12px] text-[#717784]">
              Contact : {client.contactName}
            </p>
          )}
          <span className="mt-1.5 inline-flex rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-medium text-[#525866] tabular-nums">
            {invoiceCount} {invoiceCount > 1 ? "factures" : "facture"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            aria-label={`Modifier ${client.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] transition-all active:scale-90 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label={`Supprimer ${client.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#C81E1E] transition-all active:scale-90 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 border-t border-[#F3F4F6] pt-3 text-[12.5px] text-[#6B7280]">
        {client.email && (
          <p className="flex items-center gap-2 truncate">
            <Mail className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
            {client.email}
          </p>
        )}
        {client.phone && (
          <p className="flex items-center gap-2 truncate tabular-nums">
            <Phone className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
            {client.phone}
          </p>
        )}
        {client.address && (
          <p className="flex items-center gap-2 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
            {client.address}
          </p>
        )}
      </div>
    </div>
  );
}

export function ClientsPageClient() {
  const router = useRouter();
  const {
    clients,
    invoices,
    findDuplicateClient,
    addClient,
    updateClient,
    deleteClient,
  } = useMockStore();

  const { query: globalQuery } = useGlobalSearch();
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchTapCount, setSearchTapCount] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [form, setForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<ClientRecord | null>(
    null
  );

  // Verrouillage du scroll arrière-plan + fermeture Échap lorsque la feuille est ouverte
  useEffect(() => {
    if (!modalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [modalOpen]);

  const invoiceCountByClient = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inv of invoices) {
      map[inv.clientId] = (map[inv.clientId] ?? 0) + 1;
    }
    return map;
  }, [invoices]);

  const effectiveQuery = query.trim() ? query : globalQuery;

  const filteredClients = useMemo(
    () =>
      rankBySearch(clients, effectiveQuery, (cli, q) =>
        Math.max(
          scorePrimaryField(cli.name, q),
          scoreSecondaryField(cli.contactName ?? "", q),
          scoreSecondaryField(cli.email, q),
          scoreSecondaryField(cli.phone, q),
          scoreSecondaryField(cli.address, q)
        )
      ),
    [clients, effectiveQuery]
  );

  const openAddModal = () => {
    setEditingClient(null);
    setForm(EMPTY_CLIENT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (client: ClientRecord) => {
    setEditingClient(client);
    setForm({
      type: client.type ?? (client.contactName ? "company" : "individual"),
      name: client.name,
      contactName: client.contactName ?? "",
      email: client.email,
      phone: client.phone,
      address: client.address,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const duplicateMatch = useMemo(() => {
    if (!modalOpen) return undefined;
    if (!form.name.trim() && !form.email.trim()) return undefined;
    return findDuplicateClient(form.name, form.email, editingClient?.id);
  }, [modalOpen, form.name, form.email, editingClient?.id, findDuplicateClient]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    setFormError(null);

    if (!form.name.trim()) {
      setFormError(
        form.type === "company"
          ? "Le nom de l'entreprise est obligatoire."
          : "Le nom complet du client est obligatoire."
      );
      return;
    }

    if (form.email.trim() && !form.email.includes("@")) {
      setFormError("Veuillez saisir une adresse email valide.");
      return;
    }

    if (!form.email.trim() && !form.phone.trim()) {
      setFormError("Renseignez au moins un numéro de téléphone ou un email.");
      return;
    }

    setIsSaving(true);
    try {
      if (editingClient) {
        const res = await updateClient(editingClient.id, form);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
      } else {
        const res = await addClient(form);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
      }
      setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-soft-fade space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            Clients
          </h1>
          <p className="mt-1 text-[13px] text-[#717784]">
            {clients.length}{" "}
            {clients.length > 1 ? "clients enregistrés" : "client enregistré"}{" "}
            dans votre répertoire.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.97] sm:h-9.5 sm:w-fit sm:text-[13px] cursor-pointer"
        >
          <Plus className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
          Ajouter un client
        </button>
      </div>

      {/* Carte liste des clients */}
      <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none">
        {/* Barre de recherche */}
        <div className="flex flex-col gap-3 border-b border-[#EFEFF2] px-4.5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[13.5px] font-medium text-[#111827]">
            Répertoire clients
          </p>

          <div
            onClick={() => {
              setSearchTapCount((c) => c + 1);
              searchRef.current?.focus();
            }}
            className={cn(
              "group relative flex w-full items-center rounded-xl transition-all duration-200 ease-out sm:w-[270px]",
              searchFocused &&
                "sm:w-[310px] ring-2 ring-[#111827]/12 shadow-[0_2px_10px_rgba(17,24,39,0.06)]"
            )}
          >
            <span
              key={
                searchTapCount > 0
                  ? `cli-search-${searchTapCount}`
                  : "cli-search-idle"
              }
              className={cn(
                "pointer-events-none absolute left-1.5 z-10 flex h-6.5 w-6.5 items-center justify-center rounded-lg transition-all duration-200",
                searchFocused
                  ? "bg-[#111111] text-white"
                  : "bg-[#EFEFF2] text-[#6B7280]"
              )}
            >
              <span
                className={cn(
                  "inline-flex transition-transform duration-200",
                  searchFocused ? "scale-[1.24]" : "scale-100",
                  searchFocused && searchTapCount > 0 && "animate-loupe-zoom"
                )}
              >
                <NotionSearchIcon className="h-3.5 w-3.5" />
              </span>
            </span>

            <input
              ref={searchRef}
              type="text"
              value={query}
              onFocus={() => {
                setSearchFocused(true);
                setSearchTapCount((c) => c + 1);
              }}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un client..."
              aria-label="Rechercher un client"
              className={cn(
                "h-9.5 w-full rounded-xl border pl-10 pr-8 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:outline-none",
                searchFocused
                  ? "border-[#111827]/30 bg-white"
                  : "border-[#E5E7EB] bg-[#F8F9FA] hover:border-[#D1D5DB] hover:bg-white"
              )}
            />

            {query && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Effacer la recherche"
                className="absolute right-2 inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {filteredClients.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280]">
              <NotionUsersIcon className="h-5.5 w-5.5" />
            </span>
            <p className="mt-3.5 text-[14.5px] font-medium text-[#111827]">
              Aucun client trouvé
            </p>
            <p className="mt-1 text-[13px] text-[#717784]">
              Ajoutez un nouveau client ou modifiez votre recherche.
            </p>
          </div>
        ) : (
          <>
            {/* Tableau Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#EFEFF2] text-[12.5px] font-medium text-[#6B7280]">
                    <th className="py-3.5 pl-6 pr-4 font-medium">Client</th>
                    <th className="px-4 py-3.5 font-medium">Email</th>
                    <th className="px-4 py-3.5 font-medium">Téléphone</th>
                    <th className="px-4 py-3.5 font-medium">Adresse</th>
                    <th className="px-4 py-3.5 font-medium">Factures</th>
                    <th className="py-3.5 pl-4 pr-6 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5] text-[13.5px]">
                  {filteredClients.map((client) => {
                    const invCount = invoiceCountByClient[client.id] ?? 0;
                    return (
                      <tr
                        key={client.id}
                        onClick={() => router.push(`/clients/${client.id}`)}
                        className="group cursor-pointer transition-colors duration-100 hover:bg-[#FAFAFB]"
                      >
                        <td className="py-4 pl-6 pr-4 whitespace-nowrap">
                          <p className="font-medium text-[#111827] group-hover:underline group-hover:underline-offset-2">
                            {client.name}
                          </p>
                          {client.contactName && (
                            <p className="mt-0.5 text-[12px] text-[#717784]">
                              {client.contactName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-[#6B7280] whitespace-nowrap">
                          {client.email || "—"}
                        </td>
                        <td className="px-4 py-4 text-[#6B7280] tabular-nums whitespace-nowrap">
                          {client.phone || "—"}
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-4 text-[#6B7280]">
                          {client.address || "—"}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="inline-flex rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[12px] font-medium text-[#4B5563] tabular-nums">
                            {invCount}
                          </span>
                        </td>
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="py-4 pl-4 pr-6 text-right whitespace-nowrap"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(client)}
                              title="Modifier"
                              aria-label={`Modifier ${client.name}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-95 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[#6B7280]" />
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => setClientToDelete(client)}
                              title="Supprimer"
                              aria-label={`Supprimer ${client.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#C81E1E] transition-all hover:bg-[#FEF2F2] active:scale-90 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Cartes clients tactiles sur Mobile */}
            <div className="space-y-3 bg-[#FAFAFA]/70 p-3.5 md:hidden">
              {filteredClients.map((client) => (
                <MobileClientCard
                  key={client.id}
                  client={client}
                  invoiceCount={invoiceCountByClient[client.id] ?? 0}
                  onOpen={() => router.push(`/clients/${client.id}`)}
                  onEdit={() => openEditModal(client)}
                  onDelete={() => setClientToDelete(client)}
                />
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Bottom-Sheet mobile / Modale centrée desktop : Ajouter ou Modifier un client */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#E5E7EB] bg-white shadow-[0_20px_50px_rgba(17,24,39,0.22)] sm:max-h-[88dvh] sm:max-w-[480px] sm:rounded-2xl sm:border"
          >
            {/* Poignée visuelle sur mobile */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[#E5E7EB]" />
            </div>

            {/* En-tête fixe */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#F1F2F5] px-5 pt-3 pb-4 sm:px-6 sm:pt-5">
              <div>
                <h2
                  id="client-modal-title"
                  className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#111827]"
                >
                  {editingClient ? "Modifier le client" : "Nouveau client"}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#717784]">
                  Renseignez l&apos;identité et les coordonnées du client.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8F9FA] text-[#6B7280] transition-all hover:bg-[#EFEFF2] hover:text-[#111827] active:scale-90 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Formulaire avec corps défilant + pied fixe */}
            <form
              onSubmit={handleSubmit}
              autoComplete="off"
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
                {/* Sélecteur segmenté Particulier / Entreprise */}
                <div
                  role="tablist"
                  aria-label="Type de client"
                  className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3F4F6] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={form.type === "individual"}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, type: "individual" }))
                    }
                    className={cn(
                      "flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium transition-all duration-150 cursor-pointer",
                      form.type === "individual"
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                        : "text-[#6B7280] hover:text-[#111827]"
                    )}
                  >
                    <User className="h-3.5 w-3.5" />
                    Particulier
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={form.type === "company"}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, type: "company" }))
                    }
                    className={cn(
                      "flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium transition-all duration-150 cursor-pointer",
                      form.type === "company"
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                        : "text-[#6B7280] hover:text-[#111827]"
                    )}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Entreprise
                  </button>
                </div>

                {formError && (
                  <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                    {formError}
                  </p>
                )}

                {duplicateMatch && !formError && (
                  <div className="flex flex-col gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[12.5px] text-[#92400E]">
                    <p>
                      Le client{" "}
                      <strong className="font-semibold">
                        {duplicateMatch.name}
                      </strong>{" "}
                      existe déjà dans votre répertoire.
                    </p>
                    {!editingClient && (
                      <button
                        type="button"
                        onClick={() => openEditModal(duplicateMatch)}
                        className="w-fit font-semibold text-[#111827] underline underline-offset-2 hover:text-[#374151] cursor-pointer"
                      >
                        Modifier ce client à la place →
                      </button>
                    )}
                  </div>
                )}

                {/* Champ principal : Nom complet ou Nom de l'entreprise */}
                <div>
                  <label
                    htmlFor="client-name"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    {form.type === "company"
                      ? "Nom de l'entreprise"
                      : "Nom complet du client"}{" "}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative mt-1.5">
                    {form.type === "company" ? (
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    ) : (
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    )}
                    <input
                      id="client-name"
                      name="izifacture_client_name"
                      type="text"
                      autoComplete="off"
                      enterKeyHint="next"
                      value={form.name}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder={
                        form.type === "company"
                          ? "Ex: Teranga Logistique SARL"
                          : "Ex: Moussa Diallo"
                      }
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    />
                  </div>
                </div>

                {/* Personne de contact (uniquement si Entreprise) */}
                {form.type === "company" && (
                  <div>
                    <label
                      htmlFor="client-contact"
                      className="block text-[12.5px] font-medium text-[#374151]"
                    >
                      Nom du responsable / contact{" "}
                      <span className="font-normal text-[#9CA3AF]">
                        (optionnel)
                      </span>
                    </label>
                    <div className="relative mt-1.5">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        id="client-contact"
                        name="izifacture_client_contact"
                        type="text"
                        autoComplete="off"
                        enterKeyHint="next"
                        value={form.contactName}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            contactName: e.target.value,
                          }))
                        }
                        placeholder="Ex: Amadou Sow"
                        className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                      />
                    </div>
                  </div>
                )}

                {/* Téléphone */}
                <div>
                  <label
                    htmlFor="client-phone"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Téléphone / WhatsApp
                  </label>
                  <div className="relative mt-1.5">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="client-phone"
                      name="izifacture_client_phone"
                      type="tel"
                      autoComplete="off"
                      enterKeyHint="next"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="+221 77 123 45 67"
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] tabular-nums transition-colors focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="client-email"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Email{" "}
                    <span className="font-normal text-[#9CA3AF]">
                      (recommandé pour l&apos;envoi PDF)
                    </span>
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="client-email"
                      name="izifacture_client_email"
                      type="email"
                      autoComplete="off"
                      enterKeyHint="next"
                      value={form.email}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, email: e.target.value }))
                      }
                      placeholder="contact@entreprise.sn"
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    />
                  </div>
                </div>

                {/* Adresse */}
                <div>
                  <label
                    htmlFor="client-address"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Adresse
                  </label>
                  <div className="relative mt-1.5">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="client-address"
                      name="izifacture_client_address"
                      type="text"
                      autoComplete="off"
                      enterKeyHint="done"
                      value={form.address}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          address: e.target.value,
                        }))
                      }
                      placeholder="Plateau, Dakar, Sénégal"
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    />
                  </div>
                </div>
              </div>

              {/* Pied fixe avec boutons pleine largeur ergonomiques sur mobile */}
              <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-[#F1F2F5] bg-[#FAFAFA] px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-end sm:bg-white sm:px-6 sm:py-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-[0.97] sm:h-9.5 sm:rounded-lg sm:text-[13px] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={Boolean(duplicateMatch)}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 sm:h-9.5 sm:rounded-lg sm:text-[13px] cursor-pointer"
                >
                  {editingClient ? "Enregistrer" : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation suppression client */}
      <ConfirmDialog
        open={Boolean(clientToDelete)}
        title={`Supprimer ${clientToDelete?.name ?? "ce client"} ?`}
        description="Le client sera retiré de votre répertoire. Les factures existantes conserveront le nom affiché."
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (clientToDelete) void deleteClient(clientToDelete.id);
          setClientToDelete(null);
        }}
        onCancel={() => setClientToDelete(null)}
      />
    </div>
  );
}
