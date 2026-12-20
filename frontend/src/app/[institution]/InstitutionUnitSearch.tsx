'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

export interface InstitutionUnitSummary {
  id: string;
  name: string;
  displayName?: string | null;
  slug: string;
  code?: string | null;
  inepCode?: string | null;
  type?: string | null;
  city?: string | null;
  state?: string | null;
  logo?: string | null;
}

interface InstitutionUnitSearchProps {
  municipalityName: string;
  units: InstitutionUnitSummary[];
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export default function InstitutionUnitSearch({
  municipalityName,
  units,
}: InstitutionUnitSearchProps) {
  const [search, setSearch] = useState('');
  const filteredUnits = useMemo(() => {
    const query = normalize(search.trim());
    if (!query) return units;

    return units.filter((unit) =>
      normalize(
        [
          unit.displayName,
          unit.name,
          unit.code,
          unit.inepCode,
          unit.city,
          unit.slug,
        ]
          .filter(Boolean)
          .join(' '),
      ).includes(query),
    );
  }, [search, units]);

  const visibleUnits = search.trim() ? filteredUnits : filteredUnits.slice(0, 8);

  return (
    <section id="buscar-escola" className="border-b border-gray-200 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
            Portal escolar
          </p>
          <h2 className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">
            Encontre sua escola
          </h2>
          <p className="mt-2 text-gray-600">
            Pesquise uma unidade de {municipalityName} para acessar o portal.
          </p>
        </div>

        <div className="mx-auto mt-7 max-w-2xl">
          <label htmlFor="institution-unit-search" className="sr-only">
            Buscar escola por nome ou código
          </label>
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
            />
            <input
              id="institution-unit-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Digite o nome ou código da escola"
              className="h-12 w-full rounded-md border border-gray-300 bg-white pl-12 pr-4 text-gray-900 shadow-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-gray-200 bg-white">
            {visibleUnits.length > 0 ? (
              <ul className="divide-y divide-gray-200">
                {visibleUnits.map((unit) => (
                  <li key={unit.id}>
                    <Link
                      href={`/escola/${encodeURIComponent(unit.slug)}/login`}
                      className="group flex min-h-16 items-center justify-between gap-4 px-4 py-3 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 sm:px-5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-gray-900">
                          {unit.displayName || unit.name}
                        </span>
                        <span className="mt-0.5 block text-sm text-gray-500">
                          {[unit.city, unit.state].filter(Boolean).join(' - ') ||
                            (unit.code ? `Código ${unit.code}` : 'Unidade escolar')}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-blue-700">
                        Acessar
                        <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-center text-sm text-gray-600">
                {units.length === 0
                  ? 'As escolas deste município ainda não estão disponíveis para acesso.'
                  : 'Nenhuma escola corresponde à busca. Confira o nome ou código e tente novamente.'}
              </p>
            )}
          </div>
          {!search.trim() && units.length > visibleUnits.length && (
            <p className="mt-2 text-center text-xs text-gray-500">
              Digite o nome ou código para localizar as demais escolas.
            </p>
          )}
          {search.trim() && filteredUnits.length > 0 && (
            <p className="mt-2 text-right text-xs text-gray-500" aria-live="polite">
              {filteredUnits.length} {filteredUnits.length === 1 ? 'escola encontrada' : 'escolas encontradas'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
