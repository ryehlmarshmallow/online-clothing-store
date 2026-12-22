import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

export const VARIANT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

export type VariantDraft = {
  key: string;
  id?: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceOverrideVnd: string;
  stockQty: string;
  active: boolean;
};

let draftCounter = 0;

export function createVariantDraft(overrides: Partial<VariantDraft> = {}): VariantDraft {
  draftCounter += 1;
  return {
    key: `variant-draft-${draftCounter}`,
    sku: '',
    size: 'S',
    color: '',
    colorHex: '',
    priceOverrideVnd: '',
    stockQty: '0',
    active: true,
    ...overrides,
  };
}

function isHexColour(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

const rowGrid =
  'grid grid-cols-[minmax(148px,1.5fr)_88px_minmax(116px,1fr)_116px_116px_108px_62px_36px] items-center gap-2';

export function VariantMatrixEditor({
  value,
  onChange,
  mode,
}: {
  value: VariantDraft[];
  onChange: (next: VariantDraft[]) => void;
  mode: 'create' | 'edit';
}) {
  const updateVariant = (key: string, patch: Partial<VariantDraft>) => {
    onChange(value.map((variant) => (variant.key === key ? { ...variant, ...patch } : variant)));
  };

  const addVariant = () => {
    onChange([...value, createVariantDraft()]);
  };

  const removeVariant = (key: string) => {
    onChange(value.filter((variant) => variant.key !== key));
  };

  const hasSavedVariants = value.some((variant) => Boolean(variant.id));

  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <div className="flex flex-col gap-1 border-b border-zinc-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-900">Variant matrix</p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">
            One row per size and colour. SKU values must stay unique across the catalogue.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addVariant} className="shrink-0">
          <Plus className="h-4 w-4" />
          Add variant
        </Button>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-225 p-4">
          <div
            className={cn(
              rowGrid,
              'px-1 pb-2 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500',
            )}
          >
            <span>SKU</span>
            <span>Size</span>
            <span>Colour</span>
            <span>Colour hex</span>
            <span>Price override</span>
            <span>Stock</span>
            <span className="text-center">Active</span>
            <span className="sr-only">Remove</span>
          </div>

          {value.length === 0 ? (
            <div className="rounded-md border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-8 text-center">
              <p className="text-sm font-medium text-zinc-900">No variants yet</p>
              <p className="mt-1 text-xs text-zinc-500">Add at least one size and colour combination to save this product.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {value.map((variant, index) => (
                <div
                  key={variant.key}
                  className={cn(rowGrid, 'rounded-md border border-zinc-100 bg-zinc-50/40 px-2 py-2')}
                >
                  <Input
                    className="h-9 font-mono text-xs"
                    value={variant.sku}
                    onChange={(event) => updateVariant(variant.key, { sku: event.target.value })}
                    placeholder={BRAND.skuPlaceholder}
                    aria-label={`SKU for variant ${index + 1}`}
                    autoComplete="off"
                  />
                  <Select
                    className="h-9 text-xs"
                    value={variant.size}
                    onChange={(event) => updateVariant(variant.key, { size: event.target.value })}
                    aria-label={`Size for variant ${index + 1}`}
                  >
                    {VARIANT_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </Select>
                  <Input
                    className="h-9 text-xs"
                    value={variant.color}
                    onChange={(event) => updateVariant(variant.key, { color: event.target.value })}
                    placeholder="Black"
                    aria-label={`Colour for variant ${index + 1}`}
                    autoComplete="off"
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-6 w-6 shrink-0 rounded border border-zinc-200"
                      style={{ backgroundColor: isHexColour(variant.colorHex) ? variant.colorHex : '#f4f4f5' }}
                    />
                    <Input
                      className="h-9 font-mono text-[11px]"
                      value={variant.colorHex}
                      onChange={(event) => updateVariant(variant.key, { colorHex: event.target.value })}
                      placeholder="#171717"
                      aria-label={`Colour hex for variant ${index + 1}`}
                      autoComplete="off"
                    />
                  </div>
                  <Input
                    className="h-9 text-right text-xs tabular-nums"
                    type="number"
                    min={0}
                    step={1000}
                    value={variant.priceOverrideVnd}
                    onChange={(event) => updateVariant(variant.key, { priceOverrideVnd: event.target.value })}
                    placeholder="Base price"
                    aria-label={`Price override for variant ${index + 1}`}
                  />
                  {variant.id ? (
                    <div
                      className="flex h-9 items-center justify-end rounded-md border border-zinc-200 bg-zinc-100 px-2 text-xs tabular-nums text-zinc-500"
                      title="Saved variant stock is managed through inventory intake"
                    >
                      {Number(variant.stockQty) || 0} on hand
                    </div>
                  ) : (
                    <Input
                      className="h-9 text-right text-xs tabular-nums"
                      type="number"
                      min={0}
                      value={variant.stockQty}
                      onChange={(event) => updateVariant(variant.key, { stockQty: event.target.value })}
                      aria-label={`Opening stock for variant ${index + 1}`}
                    />
                  )}
                  <div className="flex items-center justify-center">
                    <Checkbox
                      checked={variant.active}
                      onChange={(event) => updateVariant(variant.key, { active: event.target.checked })}
                      aria-label={`Variant ${index + 1} active`}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeVariant(variant.key)}
                    aria-label={`Remove variant ${index + 1}`}
                    className="h-9 w-9 text-zinc-400 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-zinc-100 px-4 py-3">
        <p className="text-[11px] leading-5 text-zinc-500">
          {mode === 'edit' || hasSavedVariants
            ? 'Stock for saved variants is read-only here. Send warehouse receipts through inventory intake; new rows take their opening stock from this form.'
            : 'Opening stock entered here creates the first INTAKE movement for each new variant. Leave the price override blank to inherit the base price.'}
        </p>
      </div>
    </div>
  );
}
