'use client';

import { toast } from 'react-hot-toast';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  TrashIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';
import { usersService, UsersFilterParams } from '@/services/users.service';
import { User, UserRole } from '@/types/user.types';
import { useAuthStore } from '@/stores/authStore';
import { Table, Column } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { formatCPF, formatPhone } from '@/components/ui/MaskedInput';
import { presentFriendlyError } from '@/lib/friendly-error';
import { GlobalAdminInstitutionUnitFilter } from '@/components/users/GlobalAdminInstitutionUnitFilter';
import { UserFilterTags } from '@/components/users/UserFilterTags';

export default function CoordenadoresPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    accessToken,
    institutionFilterAll,
    institutionFilterIds,
    institutionUnitFilterId,
  } = useAuthStore();
  const [filters, setFilters] = useState<UsersFilterParams>({
    page: 1,
    limit: 20,
    search: '',
    role: UserRole.COORDINATOR,
    isActive: undefined,
    institutionId: user?.institutionId,
  });
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    user: User | null;
  }>({ isOpen: false, user: null });

  // Buscar coordenadores
  const { data, isLoading, refetch } = useQuery({
    queryKey: [
      'coordinators',
      filters,
      institutionFilterAll,
      institutionFilterIds,
      institutionUnitFilterId,
    ],
    queryFn: () => usersService.findAll(filters),
    enabled: Boolean(isAuthenticated && accessToken && user?.id),
  });

  const handleDelete = async (userId: string) => {
    try {
      await usersService.remove(userId);
      refetch();
      setDeleteModal({ isOpen: false, user: null });
      toast.success('Coordenador desativado com sucesso!');
    } catch (error) {
      console.error('Erro ao remover coordenador:', error);
      presentFriendlyError(
        error,
        'Nao foi possivel remover o coordenador agora.',
      );
    }
  };

  const handlePermanentDelete = async (userId: string) => {
    try {
      await usersService.removePermanently(userId);
      refetch();
      setDeleteModal({ isOpen: false, user: null });
      toast.success('Coordenador excluído permanentemente com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir coordenador permanentemente:', error);
      presentFriendlyError(
        error,
        'Nao foi possivel excluir o coordenador permanentemente agora.',
      );
    }
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      label: 'Nome',
      render: (user) => (
        <div className="flex items-center">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={`${user.firstName} ${user.lastName}`}
              className="h-8 w-8 shrink-0 rounded-full object-cover mr-3 bg-gray-100 dark:bg-gray-700"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mr-3 text-orange-600 dark:text-orange-400 text-sm font-medium">
              {user.firstName?.charAt(0).toUpperCase() || 'C'}
            </div>
          )}
          <div>
            <div className="font-medium">
              {user.firstName} {user.lastName}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {user.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'cpf',
      label: 'CPF',
      render: (user) => (user.cpf ? formatCPF(user.cpf) : '-'),
    },
    {
      key: 'phone',
      label: 'Telefone',
      render: (user) => (user.phone ? formatPhone(user.phone) : '-'),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (user) => (
        <Badge variant={user.isActive ? 'success' : 'error'} size="sm">
          {user.isActive ? 'Ativo' : 'Inativo'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Ações',
      render: (user) => (
        <div className="flex gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/admin/users/${user.id}`);
            }}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400"
            title="Visualizar"
          >
            <EyeIcon className="h-5 w-5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/admin/coordenadores/${user.id}/edit`);
            }}
            className="text-gray-600 hover:text-gray-700 dark:text-gray-400"
            title="Editar"
          >
            <PencilIcon className="h-5 w-5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteModal({ isOpen: true, user });
            }}
            className="text-red-600 hover:text-red-700 dark:text-red-400"
            title="Remover"
          >
            <TrashIcon className="h-5 w-5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Coordenadores
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Gerencie os coordenadores pedagógicos da instituição
        </p>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 mb-6">
        <div className="flex flex-col gap-3">
          <GlobalAdminInstitutionUnitFilter />
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Buscar por nome, email ou CPF..."
                value={filters.search}
                onChange={(e) =>
                  setFilters({ ...filters, search: e.target.value, page: 1 })
                }
                leftIcon={
                  <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
                }
              />
            </div>
            <div className="w-full sm:w-36">
              <Select
                options={[
                  { value: '', label: 'Todos' },
                  { value: 'true', label: 'Ativos' },
                  { value: 'false', label: 'Inativos' },
                ]}
                value={filters.isActive?.toString() || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    isActive: e.target.value
                      ? e.target.value === 'true'
                      : undefined,
                    page: 1,
                  })
                }
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <UserFilterTags
          isActive={filters.isActive}
          onStatusChange={(isActive) => setFilters({ ...filters, isActive, page: 1 })}
        />
      </div>

      {/* Header com botão de criar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
        <div>
          {data && (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {data.meta.total} coordenador(es) encontrado(s)
            </p>
          )}
        </div>
        <Button
          onClick={() => router.push('/admin/coordenadores/new')}
          leftIcon={<PlusIcon className="h-5 w-5" />}
          className="w-full sm:w-auto"
        >
          Novo Coordenador
        </Button>
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden">
        <Table
          data={data?.data || []}
          columns={columns}
          keyExtractor={(user) => user.id}
          isLoading={isLoading}
          emptyMessage="Nenhum coordenador encontrado"
        />
      </div>

      {/* Paginação */}
      {data && data.meta.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            meta={data.meta}
            onPageChange={(page) => setFilters({ ...filters, page })}
          />
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      <Modal
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ isOpen: false, user: null })}
        title="Remover Coordenador"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-gray-600 dark:text-gray-400">
            Tem certeza que deseja remover o coordenador{' '}
            <strong>
              {deleteModal.user?.firstName} {deleteModal.user?.lastName}
            </strong>
            ?
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <p>
              <strong>Desativar</strong> mantém o coordenador no banco, apenas
              marcando-o como inativo.
            </p>
            {user?.role === UserRole.SUPER_ADMIN && (
              <p className="mt-2">
                <strong>Excluir permanentemente</strong> remove o coordenador de
                forma definitiva.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3 justify-end">
            <Button
              variant="secondary"
              onClick={() => setDeleteModal({ isOpen: false, user: null })}
            >
              Cancelar
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                deleteModal.user && handleDelete(deleteModal.user.id)
              }
            >
              Apenas desativar
            </Button>
            {user?.role === UserRole.SUPER_ADMIN && (
              <Button
                variant="danger"
                onClick={() =>
                  deleteModal.user && handlePermanentDelete(deleteModal.user.id)
                }
              >
                Excluir permanentemente
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
