import React, { useState, useEffect } from 'react';
import { X, Beer, Sparkles } from 'lucide-react';
import { POST_TONES, PostTone, PersonalityProfile } from '../types';

interface NewCheckinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (checkinData: any) => Promise<void>;
  isSubmitting: boolean;
  defaultTone?: PostTone;
  personalities?: PersonalityProfile[];
  defaultPersonality?: string;
}

export const NewCheckinModal: React.FC<NewCheckinModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  defaultTone = 'vibrant',
  personalities = [],
  defaultPersonality = 'none',
}) => {
  const [beerName, setBeerName] = useState('Putty Double IPA');
  const [brewery, setBrewery] = useState('Verdant Brewing Co');
  const [style, setStyle] = useState('IPA - Imperial / Double New England');
  const [abv, setAbv] = useState('8.0%');
  const [venue, setVenue] = useState('The Craft Beer Co. Clerkenwell');
  const [venueLocation, setVenueLocation] = useState('London, United Kingdom');
  const [rating, setRating] = useState('4.75');
  const [comment, setComment] = useState('The annual release that never misses! Intense mango pulp, crushed pineapple, candied citrus, and a lush velvety oat body.');
  const [photoUrl, setPhotoUrl] = useState<string | null>('/src/assets/images/hoplogger_beer_checkin_1796988919375.jpg');
  const [tone, setTone] = useState<PostTone>(defaultTone);
  const [personality, setPersonality] = useState<string>(defaultPersonality || 'none');
  const [customToneNotes, setCustomToneNotes] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTone(defaultTone);
      setPersonality(defaultPersonality || 'none');
    }
  }, [isOpen, defaultTone, defaultPersonality]);

  if (!isOpen) return null;

  const samplePhotos = [
    { label: 'No Photo (Text-Only)', url: null },
    { label: 'Hazy DIPA Pint', url: '/src/assets/images/hoplogger_beer_checkin_1796988919375.jpg' },
    { label: 'Stout Pour', url: '/src/assets/images/hoplogger_craft_pour_1796988917837.jpg' },
    { label: 'Tasting Flight & Pub', url: '/src/assets/images/hoplogger_hero_banner_1796988916882.jpg' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      beerName,
      brewery,
      style,
      abv,
      venue,
      venueLocation,
      rating: parseFloat(rating),
      comment,
      photoUrl,
      tone,
      personality,
      customToneNotes,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl text-stone-100">
        <div className="p-5 border-b border-stone-800 flex items-center justify-between sticky top-0 bg-stone-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Beer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Log / Test Untappd Check-in
              </h3>
              <p className="text-xs text-stone-400">
                Trigger immediate AI post generation, Bluesky, Instagram & Facebook publishing.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Beer Name
              </label>
              <input
                type="text"
                value={beerName}
                onChange={(e) => setBeerName(e.target.value)}
                required
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Brewery
              </label>
              <input
                type="text"
                value={brewery}
                onChange={(e) => setBrewery(e.target.value)}
                required
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Style
              </label>
              <input
                type="text"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  ABV
                </label>
                <input
                  type="text"
                  value={abv}
                  onChange={(e) => setAbv(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-300 block mb-1">
                  Rating (out of 5)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="5.0"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Venue
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                required
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Venue Location (City & Country)
              </label>
              <input
                type="text"
                value={venueLocation}
                onChange={(e) => setVenueLocation(e.target.value)}
                placeholder="e.g. Bruges, Belgium"
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Check-in Comment / Personal Review Notes
              </label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
                className="w-full bg-stone-950 border border-stone-800 rounded-lg p-3 text-xs text-stone-100 focus:outline-none focus:border-amber-400 leading-relaxed"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Post Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as PostTone)}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              >
                {POST_TONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} — {t.description}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Writing Personality
              </label>
              <select
                value={personality}
                onChange={(e) => setPersonality(e.target.value)}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
              >
                <option value="none">None (Standard Voice)</option>
                {personalities.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sourceWork ? `${p.name} (${p.sourceWork})` : p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-300 block mb-1">
                Optional Style Note
              </label>
              <input
                type="text"
                value={customToneNotes}
                onChange={(e) => setCustomToneNotes(e.target.value)}
                maxLength={200}
                placeholder="e.g. cheeky Friday night vibe"
                className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Photo Choice */}
            <div className="sm:col-span-2 space-y-2">
              <label className="text-xs font-medium text-stone-300 block">
                Check-in Photo
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {samplePhotos.map((photo) => (
                  <div
                    key={photo.label}
                    onClick={() => setPhotoUrl(photo.url)}
                    className={`border rounded-lg p-1.5 cursor-pointer transition-all ${
                      photoUrl === photo.url
                        ? 'border-amber-400 bg-amber-950/20'
                        : 'border-stone-800 hover:border-stone-700 bg-stone-950'
                    }`}
                  >
                    {photo.url ? (
                      <img
                        src={photo.url}
                        alt={photo.label}
                        className="w-full h-14 object-cover rounded mb-1"
                      />
                    ) : (
                      <div className="w-full h-14 bg-stone-900 border border-stone-800 rounded mb-1 flex items-center justify-center text-stone-400">
                        <Beer className="w-5 h-5 text-amber-500/60" />
                      </div>
                    )}
                    <span className="text-[10px] text-stone-300 block text-center truncate">
                      {photo.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Posts & Publish</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
