import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, Star, Shield, Zap, Users } from 'lucide-react';
import { useCatalog } from './context/CatalogContext';
import { KIN_TALENTS } from './data/kin_talents';
import { confirmKinTalent } from './utils/kin';
import { searchItems } from './utils/search';
import Highlight, { DidYouMean } from './components/common/Highlight';

const TalentCard = ({ talent, isExpanded, onToggle, knownTalent, onLearnTalent, query = '' }) => {
    const maxRank = talent.ranks?.length || 1;
    const isKnown = Boolean(knownTalent);
    const isMaxRank = isKnown && knownTalent.rank >= maxRank;
    const actionLabel = !isKnown
        ? 'Naučiť sa talent'
        : isMaxRank
            ? 'Už ovládaš'
            : `Zvýšiť úroveň (${knownTalent.rank}/${maxRank})`;

    return (
        <div className="bg-fl-paper-bright border border-fl-paper rounded-lg mb-3 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isExpanded}
                className="w-full min-h-14 p-3 flex items-center justify-between text-left bg-fl-paper-light border-b border-fl-paper transition-colors hover:bg-fl-paper active:bg-fl-paper"
            >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`p-2 rounded-full shrink-0 ${talent.profession || talent.kin ? 'bg-fl-primary text-white' : 'bg-fl-border text-fl-surface'}`} aria-hidden="true">
                        {talent.kin ? <Users size={16} /> : talent.profession ? <Shield size={16} /> : <Star size={16} />}
                    </div>
                    <div className="min-w-0">
                        <h4 className="font-bold text-fl-surface uppercase tracking-wide text-sm break-words"><Highlight text={talent.name} query={query} /></h4>
                        {(talent.profession || talent.kin) && <span className="text-[10px] font-mono text-fl-primary uppercase">{talent.profession || `Rodový – ${talent.kin}`}</span>}
                    </div>
                </div>
                <span className="text-fl-primary shrink-0 ml-2" aria-hidden="true">
                    <ChevronDown size={20} className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                </span>
            </button>

            {isExpanded && (
                <div className="p-4 bg-fl-card animate-in fade-in duration-200">
                    {talent.description && (
                        <p className="text-sm text-fl-surface-hover leading-relaxed font-serif italic mb-3 pb-3 border-b border-fl-paper">
                            {talent.description}
                        </p>
                    )}
                    {talent.ranks.length > 0 && (
                        <div className="space-y-3">
                            {talent.ranks.map((rank, i) => (
                                <div key={i} className="flex gap-3 text-sm">
                                    <div className="min-w-[24px] h-6 flex items-center justify-center bg-fl-paper text-fl-primary font-bold rounded-full text-xs">
                                        {rank.rank}
                                    </div>
                                    <p className="text-fl-surface-hover leading-relaxed">{rank.description}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="mt-4 pt-3 border-t border-fl-paper flex flex-col gap-2">
                        {isKnown && (
                            <div className="text-[11px] uppercase tracking-wider text-fl-text-muted">
                                Aktuálna úroveň v denníku: <span className="font-bold text-fl-primary">{knownTalent.rank}/{maxRank}</span>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isMaxRank && onLearnTalent) {
                                    onLearnTalent(talent);
                                }
                            }}
                            disabled={!onLearnTalent || isMaxRank}
                            className={`w-full py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${
                                isMaxRank
                                    ? 'bg-fl-paper text-fl-text-muted border border-fl-paper cursor-not-allowed'
                                    : 'bg-fl-primary text-white hover:bg-fl-primary-hover border border-fl-primary-hover shadow-sm'
                            }`}
                        >
                            <Zap size={14} />
                            {actionLabel}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const TalentsSection = ({ char, onLearnTalent }) => {
    const { talents: catalogTalents } = useCatalog();
    const [activeTab, setActiveTab] = useState('profession'); // 'profession' | 'general' | 'kin'
    const [search, setSearch] = useState('');
    const [expanded, setExpanded] = useState({});
    const knownTalents = Array.isArray(char?.talents) ? char.talents : [];

    const handleLearnTalent = async (talent) => {
        if (await confirmKinTalent(char, talent)) onLearnTalent(talent);
    };

    const toggleExpand = (id) => {
        setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
    };

    // Fulltext search across ALL categories when search is active
    const filteredList = useMemo(() => {
        const lowerSearch = search.toLowerCase().trim();

        if (!lowerSearch) {
            // No search — show only the selected tab
            if (activeTab === 'kin') return KIN_TALENTS;
            return activeTab === 'profession' ? catalogTalents.profession : catalogTalents.general;
        }

        // Search active — search across BOTH profession and general
        const allTalents = [
            ...(catalogTalents.profession || []).map(t => ({ ...t, _source: 'profession' })),
            ...(catalogTalents.general || []).map(t => ({ ...t, _source: 'general' })),
            ...KIN_TALENTS.map(t => ({ ...t, _source: 'kin' }))
        ];

        // Hľadanie bez diakritiky a s preklepmi, zoradené podľa zhody.
        return searchItems(allTalents, search, t => [
            { text: t.name, weight: 1 },
            { text: t.profession, weight: 0.6 },
            { text: t.kin, weight: 0.6 },
            { text: (t.ranks || []).map(r => r.description).join(' '), weight: 0.3 }
        ]);
    }, [activeTab, catalogTalents, search]);

    const isSearching = search.trim().length > 0;

    return (
        <div className="pb-20">
            {/* Search & Tabs */}
            <div className="bg-fl-paper-bright pb-3 pt-4 border-b border-fl-border mb-4">
                <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fl-primary" size={18} />
                    <input
                        type="search"
                        placeholder="Hledat talent ve všech kategoriích..."
                        aria-label="Hledat talent"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full min-h-12 pl-10 pr-4 py-2 bg-fl-card border border-fl-paper rounded-lg text-fl-surface placeholder:text-fl-text-muted focus:border-fl-primary focus:outline-none"
                    />
                </div>

                {/* Tabs — dimmed when searching */}
                <div className={`flex p-1 bg-fl-nav rounded-lg border border-fl-nav-hover transition-opacity ${isSearching ? 'opacity-40 pointer-events-none' : ''}`} role="tablist" aria-label="Kategorie talentů">
                    <button
                        onClick={() => setActiveTab('profession')}
                        role="tab"
                        aria-selected={activeTab === 'profession'}
                        className={`min-h-11 flex-1 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center justify-center gap-2 active:opacity-80
                        ${activeTab === 'profession' ? 'bg-fl-primary text-white shadow-md' : 'text-white/70 hover:text-white'}`}
                    >
                        <Shield size={14} aria-hidden="true" /> Povolání
                    </button>
                    <button
                        onClick={() => setActiveTab('general')}
                        role="tab"
                        aria-selected={activeTab === 'general'}
                        className={`min-h-11 flex-1 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center justify-center gap-2 active:opacity-80
                        ${activeTab === 'general' ? 'bg-fl-primary text-white shadow-md' : 'text-white/70 hover:text-white'}`}
                    >
                        <Star size={14} aria-hidden="true" /> Obecné
                    </button>
                    <button
                        onClick={() => setActiveTab('kin')}
                        role="tab"
                        aria-selected={activeTab === 'kin'}
                        className={`min-h-11 flex-1 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center justify-center gap-2 active:opacity-80
                        ${activeTab === 'kin' ? 'bg-fl-primary text-white shadow-md' : 'text-white/70 hover:text-white'}`}
                    >
                        <Users size={14} aria-hidden="true" /> Rodové
                    </button>
                </div>

                {/* Search result count */}
                {isSearching && (
                    <div className="mt-2 text-xs text-fl-text-muted text-center">
                        Nalezeno <span className="font-bold text-fl-primary">{filteredList.length}</span> talentů ve všech kategoriích
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="space-y-1 mt-2">
                {filteredList.length > 0 ? (
                    filteredList.map(talent => (
                        <TalentCard
                            key={talent.id}
                            talent={talent}
                            isExpanded={expanded[talent.id]}
                            onToggle={() => toggleExpand(talent.id)}
                            knownTalent={knownTalents.find(item => item.id === talent.id)}
                            onLearnTalent={onLearnTalent ? handleLearnTalent : undefined}
                            query={search}
                        />
                    ))
                ) : (
                    <div className="text-center py-10 text-fl-text-muted italic">
                        Žádné talenty nenalezeny...
                        {search.trim() && (
                            <DidYouMean
                                className="mt-2 not-italic"
                                names={[...(catalogTalents.profession || []), ...(catalogTalents.general || []), ...KIN_TALENTS].map(t => t.name)}
                                query={search}
                                onPick={setSearch}
                            />
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default TalentsSection;
