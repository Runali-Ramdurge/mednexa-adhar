import { MedicineCategory } from '../models/MedicineCategory.js';
import { logAudit } from '../utils/audit.js';
import { validateCatalogImage } from '../utils/imageValidation.js';
import fs from 'node:fs/promises';

export const getCategories = async (req, res, next) => {
  try {
    const query = req.user?.role === 'STORE_ADMIN' ? {} : { isActive: true };
    const categories = await MedicineCategory.find(query).sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, count: categories.length, categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, description, icon, sortOrder, images, imageSource, imageAlt } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const category = await MedicineCategory.create({
      name,
      slug,
      description: description || '',
      icon: icon || 'Pill',
      sortOrder: sortOrder || 0,
      images: Array.isArray(images) ? images : (images ? [images] : []),
      imageSource: imageSource || '',
      imageAlt: imageAlt || `${name} category`,
    });

    await logAudit(req, {
      action: 'CATEGORY_CREATED',
      resourceType: 'MedicineCategory',
      resourceId: category._id.toString(),
      details: { name: category.name },
    });

    res.status(201).json({ success: true, message: 'Category created successfully.', category });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, icon, isActive, sortOrder, images, imageSource, imageAlt } = req.body;

    const category = await MedicineCategory.findById(id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    if (name) {
      category.name = name;
      category.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    }
    if (description !== undefined) category.description = description;
    if (icon) category.icon = icon;
    if (isActive !== undefined) category.isActive = isActive;
    if (sortOrder !== undefined) category.sortOrder = sortOrder;
    if (images !== undefined) category.images = Array.isArray(images) ? images : [images];
    if (imageSource !== undefined) category.imageSource = imageSource;
    if (imageAlt !== undefined) category.imageAlt = imageAlt;

    await category.save();

    await logAudit(req, {
      action: 'CATEGORY_UPDATED',
      resourceType: 'MedicineCategory',
      resourceId: category._id.toString(),
    });

    res.json({ success: true, message: 'Category updated successfully.', category });
  } catch (error) {
    next(error);
  }
};

export const uploadCategoryImage = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No image file uploaded.' });
    try {
      await validateCatalogImage(req.file.path);
    } catch (validationError) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: validationError.message });
    }
    const imageUrl = `/uploads/catalog/${req.file.filename}`;
    res.status(201).json({ success: true, message: 'Category image uploaded.', imageUrl });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = await MedicineCategory.findByIdAndDelete(id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    await logAudit(req, {
      action: 'CATEGORY_DELETED',
      resourceType: 'MedicineCategory',
      resourceId: id,
    });

    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (error) {
    next(error);
  }
};
