import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env.js';

// Ensure directories exist
const prescriptionsDir = path.join(env.UPLOAD_DIR, 'prescriptions');
const catalogDir = path.join(env.UPLOAD_DIR, 'catalog');

[prescriptionsDir, catalogDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Storage engine for private prescriptions
const prescriptionStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, prescriptionsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `rx_${crypto.randomUUID()}${ext}`;
    cb(null, uniqueName);
  },
});

// Storage engine for catalog images
const catalogStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, catalogDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `med_${crypto.randomUUID()}${ext}`;
    cb(null, uniqueName);
  },
});

const prescriptionFileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only JPEG, PNG, WEBP, and PDF files are allowed.'), false);
  }
};

const catalogFileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Invalid catalog image. Only JPEG, PNG, and WEBP files are allowed.'), false);
};

export const uploadPrescription = multer({
  storage: prescriptionStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: prescriptionFileFilter,
});

export const uploadCatalogImage = multer({
  storage: catalogStorage,
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
  fileFilter: catalogFileFilter,
});

export const getUploadDirectories = () => ({
  prescriptionsDir,
  catalogDir,
});
