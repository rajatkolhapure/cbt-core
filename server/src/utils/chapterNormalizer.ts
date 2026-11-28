/**
 * Normalizes raw/extracted chapter names into canonical JEE chapter names
 * so that variant spellings ("&" vs "and", "Centre" vs "Center") and
 * overly granular sub-chapter splits do not create duplicate dropdown entries.
 */

const PHYSICS_CHAPTER_MAP: Record<string, string> = {
  // 1. Units and Measurements
  'units and measurements': 'Units and Measurements',
  'units dimensions and error analysis': 'Units and Measurements',
  'units dimensions error analysis': 'Units and Measurements',
  'dimensional analysis': 'Units and Measurements',

  // 2. Kinematics
  'kinematics': 'Kinematics',
  'kinematics and vectors': 'Kinematics',
  'motion in a straight line': 'Kinematics',
  'motion in a plane': 'Kinematics',

  // 3. Laws of Motion
  'laws of motion': 'Laws of Motion',
  'newtons laws of motion': 'Laws of Motion',

  // 4. Work, Energy and Power
  'work energy and power': 'Work, Energy and Power',
  'work power and energy': 'Work, Energy and Power',

  // 5. Rotational Motion
  'rotational motion': 'Rotational Motion',
  'rotational dynamics': 'Rotational Motion',
  'system of particles and rotational motion': 'Rotational Motion',
  'center of mass momentum and collision': 'Rotational Motion',
  'centre of mass momentum and collision': 'Rotational Motion',

  // 6. Gravitation
  'gravitation': 'Gravitation',

  // 7. Properties of Solids and Liquids
  'properties of solids and liquids': 'Properties of Solids and Liquids',
  'properties of matter': 'Properties of Solids and Liquids',
  'mechanical properties of solids': 'Properties of Solids and Liquids',
  'mechanical properties of fluids': 'Properties of Solids and Liquids',
  'mechanical properties of matter': 'Properties of Solids and Liquids',
  'fluid mechanics': 'Properties of Solids and Liquids',

  // 8. Thermal Properties of Matter
  'thermal properties of matter': 'Thermal Properties of Matter',
  'thermal physics': 'Thermal Properties of Matter',
  'thermal expansion': 'Thermal Properties of Matter',
  'radiation': 'Thermal Properties of Matter',

  // 9. Thermodynamics
  'thermodynamics': 'Thermodynamics',
  'thermodynamics and kinetic theory of gases': 'Thermodynamics',

  // 10. Kinetic Theory of Gases
  'kinetic theory of gases': 'Kinetic Theory of Gases',
  'kinetic theory of gases and radiation': 'Kinetic Theory of Gases',

  // 11. Oscillations
  'oscillations': 'Oscillations',
  'oscillations and waves': 'Oscillations',
  'simple harmonic motion': 'Oscillations',

  // 12. Waves
  'waves': 'Waves',
  'wave motion': 'Waves',
  'waves and sound': 'Waves',
  'waves and oscillations': 'Waves',

  // 13. Electrostatics
  'electrostatics': 'Electrostatics',
  'electrostatic potential and capacitance': 'Electrostatics',
  'capacitance and dielectrics': 'Electrostatics',
  'capacitors and capacitance': 'Electrostatics',

  // 14. Current Electricity
  'current electricity': 'Current Electricity',
  'current electricity and capacitors': 'Current Electricity',

  // 15. Magnetic Effects of Current and Magnetism
  'magnetic effects of current and magnetism': 'Magnetic Effects of Current and Magnetism',
  'magnetic effects of current': 'Magnetic Effects of Current and Magnetism',
  'moving charges and magnetism': 'Magnetic Effects of Current and Magnetism',
  'magnetism and matter': 'Magnetic Effects of Current and Magnetism',
  'magnetic properties of materials': 'Magnetic Effects of Current and Magnetism',

  // 16. Electromagnetic Induction and Alternating Currents
  'electromagnetic induction and alternating currents': 'Electromagnetic Induction and Alternating Currents',
  'electromagnetic induction and alternating current': 'Electromagnetic Induction and Alternating Currents',
  'electromagnetic induction': 'Electromagnetic Induction and Alternating Currents',
  'alternating current': 'Electromagnetic Induction and Alternating Currents',
  'alternating currents': 'Electromagnetic Induction and Alternating Currents',
  'electromagnetic oscillations': 'Electromagnetic Induction and Alternating Currents',

  // 17. Electromagnetic Waves
  'electromagnetic waves': 'Electromagnetic Waves',

  // 18. Optics
  'optics': 'Optics',
  'ray optics': 'Optics',
  'ray optics and optical instruments': 'Optics',
  'wave optics': 'Optics',

  // 19. Dual Nature of Matter and Radiation
  'dual nature of matter and radiation': 'Dual Nature of Matter and Radiation',
  'dual nature of radiation and matter': 'Dual Nature of Matter and Radiation',
  'dual nature of radiation and matter and atomic physics': 'Dual Nature of Matter and Radiation',
  'dual nature of radiation and matter and atoms and nuclei': 'Dual Nature of Matter and Radiation',
  'dual nature of radiation and matter and atoms': 'Dual Nature of Matter and Radiation',
  'dual nature of radiation and matter and nuclei': 'Dual Nature of Matter and Radiation',
  'modern physics': 'Dual Nature of Matter and Radiation',

  // 20. Atoms and Nuclei
  'atoms and nuclei': 'Atoms and Nuclei',
  'atoms': 'Atoms and Nuclei',
  'atomic structure': 'Atoms and Nuclei',
  'atomic structure and dual nature': 'Atoms and Nuclei',
  'bohrs model and atomic physics': 'Atoms and Nuclei',
  'bohrs model of hydrogen atom': 'Atoms and Nuclei',
  'nuclei': 'Atoms and Nuclei',
  'nuclei and radioactivity': 'Atoms and Nuclei',
  'nuclear physics and radioactivity': 'Atoms and Nuclei',

  // 21. Electronic Devices
  'electronic devices': 'Electronic Devices',
  'semiconductor electronics': 'Electronic Devices',
  'semiconductor devices': 'Electronic Devices',
  'semiconductor devices and digital electronics': 'Electronic Devices',

  // 22. Communication Systems
  'communication systems': 'Communication Systems',
};

function canonicalKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[,/:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeChapterName(rawName: string, subjectName?: string): string {
  const cleaned = rawName.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  const key = canonicalKey(cleaned);
  const subj = (subjectName || '').toLowerCase();

  if (!subj || subj.includes('physics')) {
    const mapped = PHYSICS_CHAPTER_MAP[key];
    if (mapped) return mapped;
  }

  // Generic normalization: standardize "&" -> "and" and collapse whitespace
  return cleaned.replace(/\s*&\s*/g, ' and ').replace(/\s+/g, ' ').trim();
}
