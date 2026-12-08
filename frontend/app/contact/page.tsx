'use client';

import { FormEvent, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useMutation } from '@/lib/hooks';
import {
  Alert,
  PageHeader,
  buttonPrimary,
  cardClass,
  inputClass,
  textareaClass,
} from '@/components/ui';

const EMPTY_FORM = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export default function ContactPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const mutation = useMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch('/api/contact', {
          method: 'POST',
          body: JSON.stringify(form),
        }),
      'Votre message a bien été envoyé. Notre équipe vous répondra rapidement.',
    );

    if (result) {
      setForm(EMPTY_FORM);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Contact"
        title="Contactez-nous"
        description="Une question sur un hackathon, un partenariat ou la plateforme ? Écrivez-nous."
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold text-white">
            Envoyez-nous un message
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Nom
              <input
                className={`${inputClass} mt-2`}
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Votre nom"
                required
                minLength={2}
                maxLength={120}
              />
            </label>

            <label className="block text-sm text-slate-300">
              Email
              <input
                type="email"
                className={`${inputClass} mt-2`}
                value={form.email}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="vous@exemple.com"
                required
                maxLength={255}
              />
            </label>
          </div>

          <label className="block text-sm text-slate-300">
            Sujet
            <input
              className={`${inputClass} mt-2`}
              value={form.subject}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  subject: event.target.value,
                }))
              }
              placeholder="Sujet du message"
              required
              minLength={2}
              maxLength={150}
            />
          </label>

          <label className="block text-sm text-slate-300">
            Message
            <textarea
              className={`${textareaClass} mt-2 min-h-32`}
              value={form.message}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  message: event.target.value,
                }))
              }
              placeholder="Votre message…"
              required
              minLength={10}
              maxLength={5000}
            />
          </label>

          {mutation.error ? <Alert tone="error">{mutation.error}</Alert> : null}
          {mutation.success ? (
            <Alert tone="success">{mutation.success}</Alert>
          ) : null}

          <button
            type="submit"
            className={buttonPrimary}
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Envoi…' : 'Envoyer le message'}
          </button>
        </form>

        <aside className="space-y-4">
          <div className={cardClass}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Notre adresse
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              123 Avenue de l’innovation
              <br />
              75000 Paris, France
            </p>
          </div>

          <div className={cardClass}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Email
            </h2>
            <a
              href="mailto:contact@esgishub.com"
              className="mt-2 block text-sm text-cyan-300 hover:text-cyan-200"
            >
              contact@esgishub.com
            </a>
          </div>

          <div className={cardClass}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Téléphone
            </h2>
            <a
              href="tel:+33123456789"
              className="mt-2 block text-sm text-cyan-300 hover:text-cyan-200"
            >
              +33 1 23 45 67 89
            </a>
          </div>

          <div className={cardClass}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Support
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Notre équipe traite les demandes du lundi au vendredi. Pour une
              urgence liée à un hackathon en cours, précisez-le dans le sujet.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
