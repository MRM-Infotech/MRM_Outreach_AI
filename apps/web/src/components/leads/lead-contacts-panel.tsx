'use client';

import React, { useEffect, useState } from 'react';
import {
  getLeadContacts,
  createContact,
  setPrimaryContact,
  deleteContact,
  LeadContactItem,
} from '@/lib/contacts-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  User,
  Star,
  Mail,
  Phone,
  Plus,
  Trash2,
  Loader2,
  Briefcase,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface LeadContactsPanelProps {
  leadId: string;
}

export function LeadContactsPanel({ leadId }: LeadContactsPanelProps) {
  const [contacts, setContacts] = useState<LeadContactItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadContacts = async () => {
    try {
      setIsLoading(true);
      const res = await getLeadContacts(leadId);
      setContacts(res);
    } catch {
      toast.error('Failed to load contacts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (leadId) {
      loadContacts();
    }
  }, [leadId]);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return;

    try {
      setIsSubmitting(true);
      await createContact(leadId, {
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        jobTitle: jobTitle.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        isPrimary,
      });
      toast.success('Contact added successfully');
      setFirstName('');
      setLastName('');
      setJobTitle('');
      setEmail('');
      setPhone('');
      setIsPrimary(false);
      setShowAddForm(false);
      await loadContacts();
    } catch {
      toast.error('Failed to add contact');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPrimary = async (contactId: string) => {
    try {
      await setPrimaryContact(contactId);
      toast.success('Designated as primary decision-maker');
      await loadContacts();
    } catch {
      toast.error('Failed to set primary contact');
    }
  };

  const handleDelete = async (contactId: string) => {
    if (!confirm('Are you sure you want to delete this contact?')) return;
    try {
      await deleteContact(contactId);
      toast.success('Contact deleted');
      await loadContacts();
    } catch {
      toast.error('Failed to delete contact');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
        <div>
          <h4 className="font-semibold text-white flex items-center gap-1.5">
            <User className="h-4 w-4 text-blue-400" />
            Decision Makers & Contacts
          </h4>
          <p className="text-[11px] text-neutral-400">
            Multiple stake-holders associated with this business
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowAddForm(!showAddForm)}
          className="h-7 text-xs border-neutral-800 bg-neutral-900 text-neutral-200 hover:text-white"
        >
          <Plus className="mr-1 h-3 w-3" />
          {showAddForm ? 'Cancel' : 'Add Contact'}
        </Button>
      </div>

      {/* Inline Add Contact Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddContact}
          className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-950/20 space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-neutral-300 block mb-1">First Name *</label>
              <Input
                placeholder="John"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-7 text-xs bg-neutral-950 border-neutral-800"
                required
              />
            </div>
            <div>
              <label className="text-[11px] text-neutral-300 block mb-1">Last Name</label>
              <Input
                placeholder="Doe"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-7 text-xs bg-neutral-950 border-neutral-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-neutral-300 block mb-1">Job Title / Role</label>
              <Input
                placeholder="CEO, Founder, Manager"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="h-7 text-xs bg-neutral-950 border-neutral-800"
              />
            </div>
            <div>
              <label className="text-[11px] text-neutral-300 block mb-1">Direct Phone</label>
              <Input
                placeholder="+1 555-0199"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-7 text-xs bg-neutral-950 border-neutral-800"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-neutral-300 block mb-1">Direct Email</label>
            <Input
              type="email"
              placeholder="john@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-7 text-xs bg-neutral-950 border-neutral-800"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-neutral-300">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="rounded border-neutral-800 bg-neutral-950 text-blue-600 focus:ring-0"
              />
              <span>Set as primary decision maker</span>
            </label>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="h-7 text-xs bg-blue-600 hover:bg-blue-500 text-white"
            >
              {isSubmitting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                'Save Contact'
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Contacts Cards List */}
      {isLoading ? (
        <div className="py-8 text-center text-neutral-500">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-500 mb-1" />
          Loading decision makers...
        </div>
      ) : contacts.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-neutral-800 rounded-xl text-neutral-500">
          No individual contacts added yet. Add a founder or manager above.
        </div>
      ) : (
        <div className="space-y-2.5">
          {contacts.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-xl border border-neutral-800 bg-neutral-900/70 hover:border-neutral-700 transition-colors flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{c.fullName}</span>
                  {c.isPrimary && (
                    <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] py-0 px-1.5 flex items-center gap-1">
                      <Star className="h-2.5 w-2.5 fill-emerald-400" /> Primary
                    </Badge>
                  )}
                  {c.jobTitle && (
                    <span className="text-[11px] text-neutral-400 font-medium">
                      • {c.jobTitle}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-neutral-400 text-[11px] pt-0.5">
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="hover:text-blue-400 flex items-center gap-1 truncate"
                    >
                      <Mail className="h-3 w-3 shrink-0" /> {c.email}
                    </a>
                  )}
                  {c.phone && (
                    <a
                      href={`tel:${c.phone}`}
                      className="hover:text-neutral-200 flex items-center gap-1"
                    >
                      <Phone className="h-3 w-3 shrink-0" /> {c.phone}
                    </a>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0">
                {!c.isPrimary && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSetPrimary(c.id)}
                    title="Make primary contact"
                    className="h-6 px-1.5 text-[10px] text-neutral-400 hover:text-emerald-400 hover:bg-neutral-800"
                  >
                    <Star className="h-3 w-3" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(c.id)}
                  className="h-6 w-6 text-neutral-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
