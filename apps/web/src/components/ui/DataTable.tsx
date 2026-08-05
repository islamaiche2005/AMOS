'use client';

import React, { useState, useMemo, ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MoreVertical } from 'lucide-react';
import { cn } from '../../lib/utils';
import { LoadingState } from './LoadingState';
import { ErrorState } from './ErrorState';
import { EmptyState } from './EmptyState';

export interface ColumnDef<T> {
  id: string;
  header: string | ReactNode;
  accessorKey?: keyof T;
  cell?: (item: T) => ReactNode;
  sortable?: boolean;
  minWidth?: string;
  align?: 'left' | 'center' | 'right';
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  
  // Unique identifier for rows (defaults to 'id')
  rowKey?: keyof T | ((item: T) => string);

  // States
  isLoading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyState?: ReactNode;

  // Sorting (Server vs Client)
  serverSorting?: boolean;
  sortBy?: string;
  sortDesc?: boolean;
  onSort?: (key: string, desc: boolean) => void;

  // Pagination (Server vs Client)
  serverPagination?: boolean;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;

  // Selection
  selectable?: boolean;
  selectedIds?: string[];
  onSelectChange?: (selectedIds: string[]) => void;
  bulkActions?: { label: string; action: string }[];
  onBulkAction?: (action: string, selectedIds: string[]) => void;

  // UI Configuration
  stickyHeader?: boolean;
  stickyFirstColumn?: boolean;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  rowKey = 'id' as keyof T,
  isLoading = false,
  error,
  onRetry,
  emptyState,
  serverSorting = false,
  sortBy,
  sortDesc = false,
  onSort,
  serverPagination = false,
  page = 1,
  totalPages = 1,
  onPageChange,
  selectable = false,
  selectedIds = [],
  onSelectChange,
  bulkActions = [],
  onBulkAction,
  stickyHeader = false,
  stickyFirstColumn = false,
  onRowClick,
  className,
}: DataTableProps<T>) {
  
  // Defensive guard: ensure data is always an array (stable reference via useMemo)
  const safeData = useMemo(() => Array.isArray(data) ? data : [], [data]);

  // --- Client Side State Fallbacks ---
  const [clientSortBy, setClientSortBy] = useState<string | null>(null);
  const [clientSortDesc, setClientSortDesc] = useState(false);
  const [clientPage, setClientPage] = useState(1);
  const clientPageSize = 10;

  const handleSort = (columnId: string) => {
    const isDesc = (serverSorting ? sortBy : clientSortBy) === columnId && !(serverSorting ? sortDesc : clientSortDesc);
    if (serverSorting && onSort) {
      onSort(columnId, isDesc);
    } else {
      setClientSortBy(columnId);
      setClientSortDesc(isDesc);
    }
  };

  const processedData = useMemo(() => {
    if (serverSorting || !clientSortBy) return safeData;
    
    return [...safeData].sort((a: any, b: any) => {
      const col = columns.find(c => c.id === clientSortBy);
      if (!col || !col.accessorKey) return 0;
      
      const valA = a[col.accessorKey];
      const valB = b[col.accessorKey];
      
      if (valA < valB) return clientSortDesc ? 1 : -1;
      if (valA > valB) return clientSortDesc ? -1 : 1;
      return 0;
    });
  }, [safeData, serverSorting, clientSortBy, clientSortDesc, columns]);

  const paginatedData = useMemo(() => {
    if (serverPagination) return processedData;
    const start = (clientPage - 1) * clientPageSize;
    return processedData.slice(start, start + clientPageSize);
  }, [processedData, serverPagination, clientPage, clientPageSize]);

  const actualTotalPages = serverPagination ? totalPages : Math.ceil(processedData.length / clientPageSize);
  const actualPage = serverPagination ? page : clientPage;

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > actualTotalPages) return;
    if (serverPagination && onPageChange) {
      onPageChange(newPage);
    } else {
      setClientPage(newPage);
    }
  };

  const getRowId = (item: T): string => {
    if (typeof rowKey === 'function') return rowKey(item);
    return String(item[rowKey as keyof T]);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!onSelectChange) return;
    if (e.target.checked) {
      onSelectChange(paginatedData.map(getRowId));
    } else {
      onSelectChange([]);
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (!onSelectChange) return;
    if (checked) {
      onSelectChange([...selectedIds, id]);
    } else {
      onSelectChange(selectedIds.filter(v => v !== id));
    }
  };

  const allCurrentSelected = paginatedData.length > 0 && paginatedData.every(item => selectedIds.includes(getRowId(item)));
  const someCurrentSelected = paginatedData.some(item => selectedIds.includes(getRowId(item))) && !allCurrentSelected;

  if (error) {
    return <ErrorState title="فشل في تحميل البيانات" message={error} onRetry={onRetry} />;
  }

  return (
    <div className={cn("flex flex-col w-full bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl overflow-hidden shadow-sm", className)}>
      {/* Bulk Actions Bar */}
      {selectable && selectedIds.length > 0 && bulkActions.length > 0 && (
        <div className="flex items-center justify-between p-3 bg-brand-50 dark:bg-brand-900/20 border-b border-surface-200 dark:border-surface-800">
          <span className="text-sm font-medium text-brand-700 dark:text-brand-300">
            تم تحديد {selectedIds.length} عنصر
          </span>
          <div className="flex gap-2">
            {bulkActions.map(action => (
              <button
                key={action.action}
                onClick={() => onBulkAction?.(action.action, selectedIds)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-200 border border-surface-300 dark:border-surface-700 rounded-md hover:bg-surface-50 dark:hover:bg-surface-700 transition-colors"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Table Wrapper (Virtualization-ready structural container) */}
      <div className="w-full overflow-x-auto relative min-h-[200px]">
        {isLoading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/50 dark:bg-surface-900/50 backdrop-blur-[1px]">
            <LoadingState mode="spinner" text="" />
          </div>
        )}
        
        <table className="min-w-full text-right text-sm border-collapse">
          <thead className={cn("bg-surface-50 dark:bg-surface-800 border-b border-surface-200 dark:border-surface-700", stickyHeader && "sticky top-0 z-10")}>
            <tr>
              {selectable && (
                <th scope="col" className={cn("p-4 w-12", stickyFirstColumn && "sticky right-0 bg-surface-50 dark:bg-surface-800 z-10")}>
                  <input 
                    type="checkbox" 
                    className="w-4 h-4 rounded border-surface-300 text-brand-600 focus:ring-brand-600"
                    checked={allCurrentSelected}
                    ref={input => { if (input) input.indeterminate = someCurrentSelected; }}
                    onChange={handleSelectAll}
                    disabled={isLoading || paginatedData.length === 0}
                  />
                </th>
              )}
              {columns.map((col, idx) => {
                const isActiveSort = (serverSorting ? sortBy : clientSortBy) === col.id;
                const isDesc = serverSorting ? sortDesc : clientSortDesc;
                const isFirstCol = idx === 0 && !selectable;
                
                return (
                  <th 
                    key={col.id} 
                    scope="col" 
                    className={cn(
                      "px-4 py-3 font-semibold text-surface-600 dark:text-surface-300 whitespace-nowrap",
                      col.align === 'center' ? 'text-center' : col.align === 'left' ? 'text-left' : 'text-right',
                      col.sortable && "cursor-pointer hover:bg-surface-100 dark:hover:bg-surface-700 select-none",
                      stickyFirstColumn && isFirstCol && "sticky right-0 bg-surface-50 dark:bg-surface-800 z-10"
                    )}
                    style={{ minWidth: col.minWidth }}
                    onClick={() => col.sortable && handleSort(col.id)}
                  >
                    <div className={cn("flex items-center gap-2", col.align === 'center' ? 'justify-center' : col.align === 'left' ? 'flex-row-reverse' : 'justify-start')}>
                      {col.header}
                      {col.sortable && (
                        <div className="flex flex-col text-surface-400">
                          {isActiveSort ? (
                            isDesc ? <ArrowDown className="w-3 h-3 text-brand-600" /> : <ArrowUp className="w-3 h-3 text-brand-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 opacity-30" />
                          )}
                        </div>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-200 dark:divide-surface-800">
            {paginatedData.length === 0 && !isLoading ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="p-0">
                  {emptyState || <EmptyState title="لا توجد بيانات" description="لم يتم العثور على أية سجلات." />}
                </td>
              </tr>
            ) : (
              paginatedData.map((item, rowIdx) => {
                const id = getRowId(item);
                const isSelected = selectedIds.includes(id);
                return (
                  <tr 
                    key={id}
                    onClick={() => onRowClick?.(item)}
                    className={cn(
                      "group transition-colors",
                      onRowClick && "cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-800/50",
                      isSelected ? "bg-brand-50/50 dark:bg-brand-900/10" : "bg-white dark:bg-surface-900"
                    )}
                  >
                    {selectable && (
                      <td className={cn("p-4 w-12", stickyFirstColumn && "sticky right-0 bg-inherit z-0")}>
                        <div className="flex items-center h-full" onClick={e => e.stopPropagation()}>
                          <input 
                            type="checkbox" 
                            className="w-4 h-4 rounded border-surface-300 text-brand-600 focus:ring-brand-600"
                            checked={isSelected}
                            onChange={(e) => handleSelectRow(id, e.target.checked)}
                          />
                        </div>
                      </td>
                    )}
                    {columns.map((col, colIdx) => {
                      const isFirstCol = colIdx === 0 && !selectable;
                      return (
                        <td 
                          key={col.id} 
                          className={cn(
                            "px-4 py-3 align-middle",
                            col.align === 'center' ? 'text-center' : col.align === 'left' ? 'text-left' : 'text-right',
                            stickyFirstColumn && isFirstCol && "sticky right-0 bg-inherit z-0"
                          )}
                        >
                          {col.cell ? col.cell(item) : (col.accessorKey ? String(item[col.accessorKey]) : null)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {(actualTotalPages > 1) && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-800/50">
          <div className="text-sm text-surface-500 dark:text-surface-400">
            الصفحة {actualPage} من {actualTotalPages}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => handlePageChange(1)}
              disabled={actualPage === 1 || isLoading}
              className="p-1.5 rounded-md text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50 transition-colors"
              aria-label="First page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handlePageChange(actualPage - 1)}
              disabled={actualPage === 1 || isLoading}
              className="p-1.5 rounded-md text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50 transition-colors"
              aria-label="Previous page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            
            <div className="px-3 py-1 text-sm font-medium bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-md">
              {actualPage}
            </div>
            
            <button
              onClick={() => handlePageChange(actualPage + 1)}
              disabled={actualPage === actualTotalPages || isLoading}
              className="p-1.5 rounded-md text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50 transition-colors"
              aria-label="Next page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => handlePageChange(actualTotalPages)}
              disabled={actualPage === actualTotalPages || isLoading}
              className="p-1.5 rounded-md text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50 transition-colors"
              aria-label="Last page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
