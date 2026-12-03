'use client';

import React, { useEffect, useState } from 'react';
import {
  getTemplates,
  createTemplate,
  updateTemplate,
  duplicateTemplate,
  deleteTemplate,
  seedStarterTemplates,
  EmailTemplateItem,
} from '@/lib/templates-api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  FileText,
  Plus,
  Sparkles,
  Copy,
  Trash2,
  Edit,
  Search,
  Eye,
  Loader2,
  CheckCircle,
  X,
  Code,
} from 'lucide-react';
import { toast } from 'sonner';

const SAMPLE_VARIABLES = [
  'businessName',
  'location',
  'category',
  'problem',
  'website',
];

const PREVIEW_DATA: Record<string, string> = {
  businessName: 'Apex Dental Care',
  location: 'Austin, TX',
  category: 'Dental Clinic',
  problem: 'Missing online patient booking and slow mobile site',
  website: 'apexdentalofaustin.com',
};

export function TemplatesManager() {
  const [templates, setTemplates] = useState<EmailTemplateItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplateItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('outreach');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await getTemplates(searchQuery, categoryFilter);
      setTemplates(res);
    } catch {
      toast.error('Failed to load email templates');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [categoryFilter]);

  const handleOpenModal = (t?: EmailTemplateItem) => {
    if (t) {
      setEditingTemplate(t);
      setFormName(t.name);
      setFormCategory(t.category);
      setFormSubject(t.subject);
      setFormBody(t.body);
    } else {
      setEditingTemplate(null);
      setFormName('');
      setFormCategory('outreach');
      setFormSubject('Quick note regarding {{businessName}} ({{location}})');
      setFormBody(
        '<p>Hi {{businessName}} team,</p>\n<p>I noticed that {{problem}}. We can help you solve this within 7 days.</p>\n<p>Best regards,<br/>MRM Team</p>'
      );
    }
    setIsModalOpen(true);
  };

  const handleInsertVariable = (varName: string) => {
    setFormBody((prev) => `${prev} {{${varName}}}`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSubject.trim() || !formBody.trim()) {
      toast.error('Please fill in name, subject, and body');
      return;
    }

    try {
      setIsSaving(true);
      if (editingTemplate) {
        await updateTemplate(editingTemplate.id, {
          name: formName.trim(),
          category: formCategory,
          subject: formSubject.trim(),
          body: formBody.trim(),
        });
        toast.success('Template updated successfully');
      } else {
        await createTemplate({
          name: formName.trim(),
          category: formCategory,
          subject: formSubject.trim(),
          body: formBody.trim(),
        });
        toast.success('Template created successfully');
      }
      setIsModalOpen(false);
      await loadData();
    } catch {
      toast.error('Failed to save template');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await duplicateTemplate(id);
      toast.success('Template duplicated');
      await loadData();
    } catch {
      toast.error('Failed to duplicate template');
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      await deleteTemplate(id);
      toast.success('Template deleted');
      await loadData();
    } catch {
      toast.error('Failed to delete template');
    }
  };

  const handleSeedStarters = async () => {
    try {
      setIsLoading(true);
      await seedStarterTemplates();
      toast.success('Loaded 3 Pro B2B Cold Email Templates!');
      await loadData();
    } catch {
      toast.error('Failed to seed templates');
    } finally {
      setIsLoading(false);
    }
  };

  const renderLivePreview = (text: string) => {
    let output = text;
    for (const [key, val] of Object.entries(PREVIEW_DATA)) {
      output = output.replace(new RegExp(`{{\\s*${key}\\s*}}`, 'gi'), val);
    }
    return output;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <FileText className="h-4 w-4" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Email Templates</h1>
          </div>
          <p className="text-sm text-neutral-400 mt-1">
            Dynamic variable templates with live preview, starter blueprints, and category filters.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedStarters}
            className="border-neutral-800 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 text-xs"
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-400" />
            Load 3 Pro Starters
          </Button>
          <Button
            size="sm"
            onClick={() => handleOpenModal()}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Template
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            className="pl-9 bg-neutral-900 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {['ALL', 'outreach', 'follow-up', 'opportunity', 'general'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200'
              }`}
            >
              {cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      {isLoading ? (
        <div className="py-20 text-center text-neutral-500">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-500 mb-2" />
          Loading templates...
        </div>
      ) : templates.length === 0 ? (
        <Card className="border-neutral-800 bg-neutral-900/60 p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-neutral-600 mb-3" />
          <h3 className="text-base font-semibold text-white">No templates found</h3>
          <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
            Get started right away by loading our 3 pre-tested B2B cold outreach starter templates.
          </p>
          <Button
            size="sm"
            onClick={handleSeedStarters}
            className="mt-4 bg-blue-600 hover:bg-blue-500 text-white text-xs"
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Load Starters Now
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <Card
              key={tpl.id}
              className="border-neutral-800 bg-neutral-900/80 hover:border-neutral-700 transition-all flex flex-col justify-between"
            >
              <CardHeader className="p-4 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm font-semibold text-white line-clamp-1">
                    {tpl.name}
                  </CardTitle>
                  <Badge className="bg-neutral-800 text-neutral-300 border-neutral-700 text-[10px] uppercase font-mono">
                    {tpl.category}
                  </Badge>
                </div>
                <CardDescription className="text-xs text-neutral-400 line-clamp-1 mt-1">
                  Sub: <span className="text-neutral-300">{tpl.subject}</span>
                </CardDescription>
              </CardHeader>

              <CardContent className="p-4 pt-2 space-y-3">
                <div className="bg-neutral-950 p-2.5 rounded-lg border border-neutral-800/80 text-xs text-neutral-400 line-clamp-3 font-mono leading-relaxed">
                  {tpl.body.replace(/<[^>]*>/g, '')}
                </div>

                {/* Variables Chips */}
                {tpl.variables?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {tpl.variables.slice(0, 4).map((v) => (
                      <span
                        key={v}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-950/60 text-blue-300 border border-blue-800/40"
                      >
                        {`{{${v}}}`}
                      </span>
                    ))}
                    {tpl.variables.length > 4 && (
                      <span className="text-[10px] text-neutral-500">
                        +{tpl.variables.length - 4} more
                      </span>
                    )}
                  </div>
                )}

                {/* Action Footer */}
                <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between">
                  <span className="text-[10px] text-neutral-500">
                    Updated {new Date(tpl.updatedAt).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => handleDuplicate(tpl.id, e)}
                      title="Duplicate"
                      className="h-7 w-7 text-neutral-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenModal(tpl)}
                      title="Edit"
                      className="h-7 w-7 text-neutral-400 hover:text-white"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => handleDelete(tpl.id, e)}
                      title="Delete"
                      className="h-7 w-7 text-neutral-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Split Modal: Create / Edit Template */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-4 px-6 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-white">
                  {editingTemplate ? 'Edit Template' : 'Create New Template'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Split Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2">
              {/* Left Column: Form Controls */}
              <div className="p-6 space-y-4 border-r border-neutral-800">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Template Name</label>
                  <Input
                    placeholder="e.g., Dental Clinic Pitch"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="bg-neutral-950 border-neutral-800 text-xs text-white"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Category / Tone</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="outreach">Outreach (Cold Pitch)</option>
                    <option value="follow-up">Follow-up</option>
                    <option value="opportunity">Opportunity / Rebuild</option>
                    <option value="general">General</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Subject Line</label>
                  <Input
                    placeholder="Subject with {{variables}}..."
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="bg-neutral-950 border-neutral-800 text-xs text-white font-mono"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-neutral-300">Email Body (HTML / Text)</label>
                  </div>
                  <Textarea
                    placeholder="Write body..."
                    value={formBody}
                    onChange={(e) => setFormBody(e.target.value)}
                    rows={8}
                    className="bg-neutral-950 border-neutral-800 text-xs text-white font-mono leading-relaxed"
                    required
                  />
                </div>

                {/* Quick Insert Variable Chips */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-medium text-neutral-400 block">
                    Click to insert dynamic variable:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_VARIABLES.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleInsertVariable(v)}
                        className="px-2 py-0.5 rounded text-[11px] font-mono bg-neutral-800 hover:bg-blue-900/40 text-neutral-300 hover:text-blue-300 border border-neutral-700 transition-colors"
                      >
                        +{`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Sample Rendered Preview */}
              <div className="p-6 bg-neutral-950/40 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400 mb-3">
                    <Eye className="h-3.5 w-3.5" />
                    Live Rendered Preview (Sample Business)
                  </div>

                  <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/90 text-xs space-y-3">
                    <div>
                      <span className="text-neutral-500 text-[10px] block">Subject</span>
                      <p className="font-semibold text-white mt-0.5">
                        {renderLivePreview(formSubject) || 'Enter a subject line...'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-neutral-800">
                      <span className="text-neutral-500 text-[10px] block mb-1">Body Preview</span>
                      <div className="text-neutral-300 space-y-2 leading-relaxed whitespace-pre-wrap">
                        {(renderLivePreview(formBody) || 'Start typing body...')
                          .split(/\n\s*\n/)
                          .map((paragraph, idx) => (
                            <p key={idx}>{paragraph}</p>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-neutral-800 bg-neutral-900 text-[11px] text-neutral-400 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Variables are dynamically replaced for each recipient before sending.</span>
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="col-span-full p-4 border-t border-neutral-800 flex items-center justify-end gap-3 bg-neutral-950/80">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                  className="text-xs text-neutral-400 hover:text-white"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : editingTemplate ? (
                    'Update Template'
                  ) : (
                    'Create Template'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
