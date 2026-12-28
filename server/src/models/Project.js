const mongoose = require('mongoose');

const credentialSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Key is required'],
      trim: true,
    },
    value: {
      type: String,
      default: '',
    },
    isSecret: {
      type: Boolean,
      default: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    category: { type: String, default: 'General' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const renewalSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Item name is required'], trim: true },
    category: {
      type: String,
      enum: ['Domain', 'SSL', 'Hosting', 'API Key', 'Subscription', 'Other'],
      default: 'Domain',
    },
    expiryDate: { type: Date, required: [true, 'Expiry date is required'] },
    provider: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const updateLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    message: { type: String, required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedByName: { type: String, default: 'System' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    environment: {
      type: String,
      enum: ['Development', 'Staging', 'Production', 'Other'],
      default: 'Development',
    },
    status: {
      type: String,
      enum: ['In Progress', 'Live', 'Maintenance', 'Completed'],
      default: 'In Progress',
    },
    links: {
      liveUrl: { type: String, default: '', trim: true },
      stagingUrl: { type: String, default: '', trim: true },
      githubUrl: { type: String, default: '', trim: true },
      figmaUrl: { type: String, default: '', trim: true },
      apiDocsUrl: { type: String, default: '', trim: true },
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    credentials: [credentialSchema],
    attachments: [attachmentSchema],
    renewals: [renewalSchema],
    updates: [updateLogSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
