'use client';

import React, { useEffect, useState } from 'react';
import {
  getServiceOfferings,
  createServiceOffering,
  updateServiceOffering,
  deleteServiceOffering,
  seedDefaultServices,
  ServiceOffering,
  CreateServiceOfferingInput,
} from '@/lib/services-api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Briefcase,
  Sparkles,
  Plus,
  RefreshCw,
  Trash2,
  DollarSign,
  Target,
  CheckCircle2,
  Layers,
  ArrowRight,
} from 'lucide-react';

export function ServiceOfferingsManager() {
  const [services, setServices] = useState<ServiceOffering[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newService, setNewService] = useState<CreateServiceOfferingInput>({
    name: '',
    category: 'Web Development',
    description: '',
    startingPrice: '$1,500',
    pitchAngle: '',
    idealPainPoints: [],
  });
  const [painPointsText, setPainPointsText] = useState('');

  const loadServices = async () => {
    try {
      setLoading(true);
      const res = await getServiceOfferings();
      setServices(res);
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, []);

  const handleSeedDefaults = async () => {
    try {
      setSeeding(true);
      await seedDefaultServices();
      await loadServices();
    } catch (err) {
      console.error('Failed to seed defaults:', err);
    } finally {
      setSeeding(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newService.name || !newService.description) return;

    try {
      const painPoints = painPointsText
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean);

      await createServiceOffering({
        ...newService,
        idealPainPoints: painPoints,
      });

      setShowAddModal(false);
      setNewService({
        name: '',
        category: 'Web Development',
        description: '',
        startingPrice: '$1,500',
        pitchAngle: '',
        idealPainPoints: [],
      });
      setPainPointsText('');
      await loadServices();
    } catch (err) {
      console.error('Failed to create service:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this service offering?')) return;
    try {
      await deleteServiceOffering(id);
      setServices((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error('Failed to delete service:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">MRM Service Offerings Catalog</h1>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
              Agency Arsenal
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure MRM InfoTech agency services, target pain points, starting prices, and elevator pitch angles for autonomous Gemini AI cold pitch matching.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {services.length === 0 && (
            <Button
              onClick={handleSeedDefaults}
              disabled={seeding}
              variant="outline"
              size="sm"
              className="gap-2 border-primary/40 text-primary hover:bg-primary/10"
            >
              <Sparkles className={`h-4 w-4 ${seeding ? 'animate-spin' : ''}`} />
              Load MRM Core Services
            </Button>
          )}
          <Button
            onClick={() => setShowAddModal(true)}
            size="sm"
            className="gap-2 shadow-sm"
          >
            <Plus className="h-4 w-4" /> Add Custom Service
          </Button>
        </div>
      </div>

      {/* Services Grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : services.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-12 text-center bg-card/40">
          <Briefcase className="h-10 w-10 text-muted-foreground/40 mb-3" />
          <h3 className="font-semibold text-foreground text-base">No service offerings defined</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-5">
            Populate your agency catalog with MRM InfoTech's core services so Gemini AI knows exactly what solutions to pitch each audited lead.
          </p>
          <Button onClick={handleSeedDefaults} disabled={seeding} className="gap-2">
            <Sparkles className="h-4 w-4" /> Load 5 MRM Core Services
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => {
            const painPoints = Array.isArray(s.idealPainPoints) ? (s.idealPainPoints as string[]) : [];
            return (
              <Card
                key={s.id}
                className="flex flex-col justify-between border-border/80 bg-gradient-to-b from-card to-card/50 hover:border-primary/40 transition-colors"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="bg-primary/5 text-primary text-[11px] font-medium">
                      {s.category || 'Service'}
                    </Badge>
                    {s.startingPrice && (
                      <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-mono">
                        From {s.startingPrice}
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-base font-semibold mt-2 leading-snug">
                    {s.name}
                  </CardTitle>
                  <CardDescription className="text-xs line-clamp-3 mt-1">
                    {s.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pb-3 text-xs flex-1">
                  {/* Pain points matched */}
                  {painPoints.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                        <Target className="h-3 w-3 text-purple-400" /> Target Pain Points
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {painPoints.slice(0, 3).map((p, idx) => (
                          <span
                            key={idx}
                            className="bg-muted px-2 py-0.5 rounded text-[11px] text-foreground/80 leading-normal"
                          >
                            • {p}
                          </span>
                        ))}
                        {painPoints.length > 3 && (
                          <span className="text-[10px] text-muted-foreground self-center">
                            +{painPoints.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Pitch Angle */}
                  {s.pitchAngle && (
                    <div className="rounded-lg bg-blue-500/5 border border-blue-500/20 p-2.5 text-[11px] text-muted-foreground">
                      <strong className="text-blue-400 block font-medium mb-0.5">Cold Pitch Hook:</strong>
                      &ldquo;{s.pitchAngle}&rdquo;
                    </div>
                  )}
                </CardContent>

                <CardFooter className="pt-2 border-t border-border/40 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {s.isActive ? '● Active in AI prompts' : '○ Disabled'}
                  </span>
                  <Button
                    onClick={() => handleDelete(s.id)}
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Custom Service Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-2xl">
            <h2 className="text-lg font-bold">Add MRM Service Offering</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Gemini AI will cross-reference this offering against audited lead pain points to write persuasive proposals.
            </p>

            <form onSubmit={handleCreate} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="font-semibold block mb-1">Service Name</label>
                <Input
                  required
                  placeholder="e.g. AI-Powered CRM & Workflow Automation"
                  value={newService.name}
                  onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Category</label>
                  <Input
                    placeholder="e.g. Automation / Web Dev"
                    value={newService.category}
                    onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Starting Price</label>
                  <Input
                    placeholder="e.g. $2,000"
                    value={newService.startingPrice}
                    onChange={(e) => setNewService({ ...newService, startingPrice: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Service Description</label>
                <textarea
                  required
                  rows={2}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Comprehensive description of the deliverables..."
                  value={newService.description}
                  onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Target Pain Points (One per line)</label>
                <textarea
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-primary"
                  placeholder="No mobile responsive site&#10;Slow load times over 3s&#10;Lacks online booking"
                  value={painPointsText}
                  onChange={(e) => setPainPointsText(e.target.value)}
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Pitch Angle / Value Proposition Hook</label>
                <Input
                  placeholder="e.g. We noticed you have no online booking, causing missed reservations..."
                  value={newService.pitchAngle}
                  onChange={(e) => setNewService({ ...newService, pitchAngle: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Save Offering
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
