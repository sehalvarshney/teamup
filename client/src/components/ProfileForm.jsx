import { useEffect, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  AVAILABILITY_SLOTS,
  BUILDER_ROLES,
  EXPERIENCE_LEVELS,
  INTEREST_OPTIONS,
  ROLE_META
} from '../utils/constants.js';
import { getErrorMessage } from '../utils/formatters.js';

export function ProfileForm({ submitLabel = 'Save Profile', onSaved }) {
  const { user, updateUserState } = useAuth();
  const toast = useToast();

  const [taxonomy, setTaxonomy] = useState([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    username: user?.username || '',
    avatarUrl: user?.avatarUrl || '',
    headline: user?.headline || '',
    roles: user?.roles || [],
    requiredRoles: user?.requiredRoles || [],
    skills: user?.skills || [],
    interests: user?.interests || [],
    availability: user?.availability || [],
    experienceLevel: user?.experienceLevel || 2,
    college: user?.college || '',
    city: user?.city || '',
    githubUrl: user?.githubUrl || '',
    linkedinUrl: user?.linkedinUrl || '',
    portfolioUrl: user?.portfolioUrl || '',
    buildingGoal: user?.buildingGoal || ''
  });

  const [selectedSkill, setSelectedSkill] = useState('');
  const [selectedLevel, setSelectedLevel] = useState(3);

  useEffect(() => {
    api
      .get('/skills')
      .then((res) => {
        const list = res.data.data.skills || [];
        setTaxonomy(list);
        if (list.length > 0) setSelectedSkill(list[0].name);
      })
      .catch(() => {});
  }, []);

  const toggleItem = (field, value) => {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== value) : [...prev[field], value]
      };
    });
  };

  const handleAddSkill = () => {
    if (!selectedSkill) return;
    setForm((prev) => {
      const existing = prev.skills.findIndex(
        (s) => s.name.toLowerCase() === selectedSkill.toLowerCase()
      );
      const matched = taxonomy.find((t) => t.name === selectedSkill);
      const nextSkill = {
        skill: matched?._id,
        name: selectedSkill,
        level: Number(selectedLevel)
      };
      if (existing !== -1) {
        const copy = [...prev.skills];
        copy[existing] = nextSkill;
        return { ...prev, skills: copy };
      }
      return { ...prev, skills: [...prev.skills, nextSkill] };
    });
  };

  const handleRemoveSkill = (name) => {
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.name !== name)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.roles.length === 0) {
      toast.error('Please select at least one role you can perform');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put('/profile/me', {
        ...form,
        onboardingCompleted: true
      });
      updateUserState(data.data.user);
      toast.success('Profile saved successfully');
      onSaved?.(data.data.user);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Info */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Identity & Headline</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pf-name" className="block text-sm font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="pf-name"
              name="name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
          <div>
            <label htmlFor="pf-username" className="block text-sm font-semibold text-slate-700 mb-1">
              Username
            </label>
            <input
              id="pf-username"
              name="username"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pf-headline" className="block text-sm font-semibold text-slate-700 mb-1">
            Headline
          </label>
          <input
            id="pf-headline"
            name="headline"
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="React & TypeScript builder passionate about AI developer tools"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pf-college" className="block text-sm font-semibold text-slate-700 mb-1">
              College / University
            </label>
            <input
              id="pf-college"
              name="college"
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
              placeholder="GLA University"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
          <div>
            <label htmlFor="pf-city" className="block text-sm font-semibold text-slate-700 mb-1">
              City
            </label>
            <input
              id="pf-city"
              name="city"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Bengaluru"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
          <div>
            <label htmlFor="pf-exp" className="block text-sm font-semibold text-slate-700 mb-1">
              Experience Level (1–4)
            </label>
            <select
              id="pf-exp"
              name="experienceLevel"
              value={form.experienceLevel}
              onChange={(e) => setForm({ ...form, experienceLevel: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            >
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.value} — {lvl.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <fieldset>
          <legend className="text-base font-bold text-slate-900">
            Roles You Can Perform
          </legend>
          <p className="text-xs text-slate-500 mb-3">Select one or more roles you contribute to a team.</p>
          <div className="flex flex-wrap gap-2">
            {BUILDER_ROLES.map((role) => {
              const active = form.roles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleItem('roles', role)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-indigoBrand text-white border-indigoBrand shadow-sm'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {ROLE_META[role]?.label || role}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-base font-bold text-slate-900">
            Teammate Roles You Need
          </legend>
          <p className="text-xs text-slate-500 mb-3">
            Used by our compatibility engine to prioritize complementary builders.
          </p>
          <div className="flex flex-wrap gap-2">
            {BUILDER_ROLES.map((role) => {
              const active = form.requiredRoles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleItem('requiredRoles', role)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-coral text-white border-coral shadow-sm'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {ROLE_META[role]?.label || role}
                </button>
              );
            })}
          </div>
        </fieldset>
      </section>

      {/* Skills */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Skills &amp; Proficiency (1–5)</h2>
          <p className="text-xs text-slate-500">Pick technologies from the verified TeamUp taxonomy.</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            aria-label="Select skill"
            value={selectedSkill}
            onChange={(e) => setSelectedSkill(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
          >
            {taxonomy.map((sk) => (
              <option key={sk._id} value={sk.name}>
                {sk.name} ({sk.category})
              </option>
            ))}
          </select>
          <select
            aria-label="Proficiency level"
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(Number(e.target.value))}
            className="sm:w-36 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                Level {n}/5
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddSkill}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Skill
          </button>
        </div>

        {form.skills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {form.skills.map((sk) => (
              <div
                key={sk.name}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <span>{sk.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-indigoBrand-light text-indigoBrand">
                  {sk.level}/5
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(sk.name)}
                  className="text-slate-400 hover:text-rose-600"
                  aria-label={`Remove ${sk.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Interests & Availability */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <fieldset>
          <legend className="text-base font-bold text-slate-900 mb-2">Interests &amp; Domains</legend>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((interest) => {
              const active = form.interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleItem('interests', interest)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    active
                      ? 'bg-coral-light text-coral border-coral'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {interest}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-base font-bold text-slate-900 mb-2">Availability Slots</legend>
          <div className="flex flex-wrap gap-2">
            {AVAILABILITY_SLOTS.map((slot) => {
              const active = form.availability.includes(slot.id);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => toggleItem('availability', slot.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </section>

      {/* Links & Goal */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">What I Want to Build &amp; Links</h2>
        <p className="text-xs text-slate-500">
          Your GitHub, LinkedIn, and Portfolio links stay private until you mutually match with someone.
        </p>

        <div>
          <label htmlFor="pf-goal" className="block text-sm font-semibold text-slate-700 mb-1">
            What I want to build
          </label>
          <textarea
            id="pf-goal"
            name="buildingGoal"
            rows={3}
            value={form.buildingGoal}
            onChange={(e) => setForm({ ...form, buildingGoal: e.target.value })}
            placeholder="An AI-powered study companion with real-time collaborative whiteboards..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pf-github" className="block text-sm font-semibold text-slate-700 mb-1">
              GitHub URL
            </label>
            <input
              id="pf-github"
              name="githubUrl"
              type="url"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              placeholder="https://github.com/username"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
          <div>
            <label htmlFor="pf-linkedin" className="block text-sm font-semibold text-slate-700 mb-1">
              LinkedIn URL
            </label>
            <input
              id="pf-linkedin"
              name="linkedinUrl"
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/username"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
          <div>
            <label htmlFor="pf-portfolio" className="block text-sm font-semibold text-slate-700 mb-1">
              Portfolio URL
            </label>
            <input
              id="pf-portfolio"
              name="portfolioUrl"
              type="url"
              value={form.portfolioUrl}
              onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
              placeholder="https://myportfolio.dev"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigoBrand"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-hover text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : submitLabel}</span>
        </button>
      </div>
    </form>
  );
}
