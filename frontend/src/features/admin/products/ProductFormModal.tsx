import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/app/auth-provider';
import type { ProductDetail, ProductStatus, ProductUpsertInput, VariantInput } from '@/types';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  createVariantDraft,
  VariantMatrixEditor,
  type VariantDraft,
} from '@/features/admin/products/VariantMatrixEditor';

type ProductFormState = {
  slug: string;
  name: string;
  category: string;
  description: string;
  fabricSpecs: string;
  sizeChartJson: string;
  basePriceVnd: string;
  thumbnailKey: string;
  garmentTryOnKey: string;
  status: ProductStatus;
  variants: VariantDraft[];
};

function emptyForm(): ProductFormState {
  return {
    slug: '',
    name: '',
    category: '',
    description: '',
    fabricSpecs: '',
    sizeChartJson: '',
    basePriceVnd: '',
    thumbnailKey: '',
    garmentTryOnKey: '',
    status: 'ACTIVE',
    variants: [createVariantDraft()],
  };
}

function toFormState(product: ProductDetail): ProductFormState {
  return {
    slug: product.slug,
    name: product.name,
    category: product.category,
    description: product.description ?? '',
    fabricSpecs: product.fabricSpecs ?? '',
    sizeChartJson: product.sizeChartJson ?? '',
    basePriceVnd: String(product.basePriceVnd),
    thumbnailKey: product.thumbnailKey ?? '',
    garmentTryOnKey: product.garmentTryOnKey ?? '',
    status: product.status,
    variants: product.variants.map((variant) =>
      createVariantDraft({
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        priceOverrideVnd:
          variant.priceVnd !== product.basePriceVnd ? String(variant.priceVnd) : '',
        stockQty: String(variant.stockQty),
        active: variant.active,
      }),
    ),
  };
}

function validate(form: ProductFormState, mode: 'create' | 'edit') {
  const errors: Record<string, string> = {};
  const slug = form.slug.trim();

  if (!slug) errors.slug = 'Slug is required.';
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = 'Use lowercase letters, numbers, and single hyphens.';
  }
  if (!form.name.trim()) errors.name = 'Product name is required.';
  if (!form.category.trim()) errors.category = 'Category is required.';

  const basePrice = Number(form.basePriceVnd);
  if (!form.basePriceVnd.trim() || !Number.isInteger(basePrice) || basePrice < 0) {
    errors.basePriceVnd = 'Enter a whole VND amount of 0 or more.';
  }

  if (form.variants.length === 0) {
    errors.variants = 'Add at least one variant before saving.';
    return errors;
  }

  const skus = new Set<string>();
  const combinations = new Set<string>();
  let activeCount = 0;

  form.variants.forEach((variant, index) => {
    const row = index + 1;
    const sku = variant.sku.trim().toLowerCase();
    const color = variant.color.trim();

    if (!sku) errors.variants ??= `Variant ${row} needs a SKU.`;
    else if (skus.has(sku)) errors.variants ??= `Variant ${row} repeats an earlier SKU.`;
    skus.add(sku);

    if (!color) errors.variants ??= `Variant ${row} needs a colour name.`;
    if (variant.colorHex.trim() && !/^#[0-9a-fA-F]{6}$/.test(variant.colorHex.trim())) {
      errors.variants ??= `Variant ${row} colour hex must use #RRGGBB.`;
    }

    if (variant.priceOverrideVnd.trim()) {
      const priceOverride = Number(variant.priceOverrideVnd);
      if (!Number.isInteger(priceOverride) || priceOverride < 0) {
        errors.variants ??= `Variant ${row} price override must be a whole VND amount of 0 or more.`;
      }
    }

    if (!variant.id || mode === 'create') {
      const stock = Number(variant.stockQty);
      if (!variant.stockQty.trim() || !Number.isInteger(stock) || stock < 0) {
        errors.variants ??= `Variant ${row} needs a whole opening stock of 0 or more.`;
      }
    }

    const combination = `${variant.size}|${color.toLowerCase()}`;
    if (combinations.has(combination)) {
      errors.variants ??= `Variant ${row} repeats an earlier size and colour combination.`;
    }
    combinations.add(combination);

    if (variant.active) activeCount += 1;
  });

  if (activeCount === 0) errors.variants ??= 'At least one variant must stay active.';

  return errors;
}

function buildPayload(form: ProductFormState): ProductUpsertInput {
  const variants: VariantInput[] = form.variants.map((variant) => ({
    ...(variant.id ? { id: variant.id } : {}),
    sku: variant.sku.trim(),
    size: variant.size,
    color: variant.color.trim(),
    colorHex: variant.colorHex.trim() || undefined,
    priceOverrideVnd: variant.priceOverrideVnd.trim() === '' ? null : Math.round(Number(variant.priceOverrideVnd)),
    stockQty: Math.round(Number(variant.stockQty) || 0),
    active: variant.active,
  }));

  return {
    slug: form.slug.trim(),
    name: form.name.trim(),
    category: form.category.trim(),
    description: form.description.trim() || undefined,
    fabricSpecs: form.fabricSpecs.trim() || undefined,
    sizeChartJson: form.sizeChartJson.trim() || undefined,
    basePriceVnd: Math.round(Number(form.basePriceVnd) || 0),
    thumbnailKey: form.thumbnailKey.trim() || undefined,
    garmentTryOnKey: form.garmentTryOnKey.trim() || undefined,
    status: form.status,
    variants,
  };
}

function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1 text-[11px] leading-5 text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] leading-5 text-zinc-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function ProductFormModal({
  open,
  onOpenChange,
  mode,
  product = null,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  product?: ProductDetail | null;
  onSaved?: (product: ProductDetail) => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(mode === 'edit' && product ? toFormState(product) : emptyForm());
    setErrors({});
    setFormError(null);
  }, [open, mode, product]);

  const setField = (patch: Partial<ProductFormState>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const previousBasePrice = mode === 'edit' && product ? product.basePriceVnd : null;

  const mutation = useMutation({
    mutationFn: (input: ProductUpsertInput) =>
      mode === 'edit' && product
        ? api.admin.products.update(product.id, input)
        : api.admin.products.create(input),
    onSuccess: (saved, variables) => {
      const priceNeedsApproval =
        previousBasePrice !== null &&
        user?.role === 'STAFF' &&
        variables.basePriceVnd !== previousBasePrice;

      queryClient.setQueryData(['admin', 'product', saved.id], saved);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });

      toast({
        title: mode === 'edit' ? 'Product updated' : 'Product created',
        description: priceNeedsApproval
          ? `The base price change for ${saved.name} is pending manager approval. The other catalogue changes were saved.`
          : `${saved.name} was saved to the catalogue.`,
        variant: 'success',
      });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error: Error) => {
      if (error instanceof ApiError) {
        setFormError(error.message);
        if (Object.keys(error.details).length > 0) setErrors(error.details);
      } else {
        setFormError('The product could not be saved. Please try again.');
      }
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(form, mode);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;
    mutation.mutate(buildPayload(form));
  };

  const hasSavedVariants = form.variants.some((variant) => Boolean(variant.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{mode === 'edit' ? 'Edit product' : 'New product'}</DialogTitle>
          <DialogDescription>
            Manage the storefront record, fabric details, and the full size and colour matrix.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-5 pb-5">
            {formError ? (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="product-slug"
                label="Slug"
                hint="Used in the storefront URL. Lowercase kebab-case."
                error={errors.slug}
              >
                <Input
                  id="product-slug"
                  value={form.slug}
                  onChange={(event) => setField({ slug: event.target.value })}
                  placeholder="relaxed-linen-shirt"
                  autoComplete="off"
                />
              </Field>
              <Field id="product-name" label="Name" error={errors.name}>
                <Input
                  id="product-name"
                  value={form.name}
                  onChange={(event) => setField({ name: event.target.value })}
                  placeholder="Relaxed Linen Shirt"
                  autoComplete="off"
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field id="product-category" label="Category" error={errors.category}>
                <Input
                  id="product-category"
                  value={form.category}
                  onChange={(event) => setField({ category: event.target.value })}
                  placeholder="Tops"
                  autoComplete="off"
                />
              </Field>
              <Field id="product-price" label="Base price (VND)" error={errors.basePriceVnd}>
                <Input
                  id="product-price"
                  type="number"
                  min={0}
                  step={1000}
                  className="tabular-nums"
                  value={form.basePriceVnd}
                  onChange={(event) => setField({ basePriceVnd: event.target.value })}
                  placeholder="450000"
                />
              </Field>
              <Field id="product-status" label="Status">
                <Select
                  id="product-status"
                  value={form.status}
                  onChange={(event) => setField({ status: event.target.value as ProductStatus })}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="HIDDEN">Hidden</option>
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Field id="product-thumbnail" label="Thumbnail key" hint="Storage key or public path. Leave blank to generate a placeholder lookbook.">
                <Input
                  id="product-thumbnail"
                  value={form.thumbnailKey}
                  onChange={(event) => setField({ thumbnailKey: event.target.value })}
                  placeholder="public/products/relaxed-linen-shirt/main.png"
                  autoComplete="off"
                />
              </Field>
              <Field id="product-garment" label="Garment try-on key" hint="Used by the virtual fitting room as the garment reference.">
                <Input
                  id="product-garment"
                  value={form.garmentTryOnKey}
                  onChange={(event) => setField({ garmentTryOnKey: event.target.value })}
                  placeholder="public/products/relaxed-linen-shirt/tryon.png"
                  autoComplete="off"
                />
              </Field>
            </div>

            <Field id="product-description" label="Description">
              <Textarea
                id="product-description"
                rows={3}
                value={form.description}
                onChange={(event) => setField({ description: event.target.value })}
                placeholder="Fit, styling notes, and care guidance shown on the product page."
              />
            </Field>

            <div className="grid gap-4 lg:grid-cols-2">
              <Field id="product-fabric" label="Fabric specifications" hint="Short product note displayed beside the product imagery.">
                <Textarea
                  id="product-fabric"
                  rows={3}
                  value={form.fabricSpecs}
                  onChange={(event) => setField({ fabricSpecs: event.target.value })}
                  placeholder="100% European linen, 190 gsm, pre-washed."
                />
              </Field>
              <Field id="product-size-chart" label="Size chart JSON" hint="JSON object with a unit and rows of measurements keyed by size.">
                <Textarea
                  id="product-size-chart"
                  rows={3}
                  className="font-mono text-xs"
                  value={form.sizeChartJson}
                  onChange={(event) => setField({ sizeChartJson: event.target.value })}
                  placeholder='{"unit":"cm","rows":[{"size":"S","bust":84,"length":68}]}'
                />
              </Field>
            </div>

            <div>
              <VariantMatrixEditor
                value={form.variants}
                onChange={(variants) => setField({ variants })}
                mode={mode}
              />
              {errors.variants ? <p className="mt-1.5 text-[11px] leading-5 text-red-600">{errors.variants}</p> : null}
            </div>

            <div className="flex gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.7} />
              <div className="space-y-2 text-[11px] leading-5 text-zinc-600">
                <p>
                  Base price and variant price override changes made by STAFF accounts create a manager approval
                  request and do not apply until approved. MANAGER and ADMIN changes save immediately.
                </p>
                {mode === 'edit' && hasSavedVariants ? (
                  <p>
                    Existing variant stock is managed through inventory intake. Quantities for saved variants are
                    read-only in this form; new rows take their opening stock here.
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {mode === 'edit' ? 'Save changes' : 'Create product'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
