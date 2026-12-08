import { categories, products, templates } from '@/data/catalog';

export const catalogService = {
  getCategories: () => categories,
  getProducts: () => products,
  getTemplates: () => templates,
  getProduct: (id: string) => products.find((product) => product.id === id),
};
