export interface Icd10Item {
  code: string
  name: string
  nameId: string
  synonyms: string[]
}

export const ICD10_DATASET: Icd10Item[] = [
  // Penyakit Infeksi & Menular
  {
    code: 'A01.0',
    name: 'Typhoid fever',
    nameId: 'Demam Tifoid',
    synonyms: ['tipes', 'tifus', 'typhus', 'demam tifoid', 'typhoid fever', 'salmonella', 'gejala tipes'],
  },
  {
    code: 'A09',
    name: 'Infectious gastroenteritis and colitis, unspecified',
    nameId: 'Gastroenteritis dan Kolitis Infeksius (Diare)',
    synonyms: ['diare', 'mencret', 'muntaber', 'gastroenteritis', 'ge', 'gea', 'buang air besar cair', 'diare akut', 'infeksi usus'],
  },
  {
    code: 'A91',
    name: 'Dengue haemorrhagic fever',
    nameId: 'Demam Berdarah Dengue (DBD)',
    synonyms: ['dbd', 'demam berdarah', 'dhf', 'dengue', 'trombosit turun', 'infeksi dengue', 'dengue hemorrhagic fever'],
  },
  {
    code: 'A90',
    name: 'Dengue fever [classical dengue]',
    nameId: 'Demam Dengue (DD)',
    synonyms: ['demam dengue', 'dd', 'dengue fever', 'demam bintik merah'],
  },
  {
    code: 'A15.0',
    name: 'Tuberculosis of lung, confirmed by sputum microscopy with or without culture',
    nameId: 'Tuberkulosis Paru (TBC)',
    synonyms: ['tbc', 'tb paru', 'tuberkulosis', 'batuk darah', 'flek paru', 'tuberculosis', 'batuk lama', 'batuk berdahak berdarah'],
  },
  {
    code: 'B01.9',
    name: 'Varicella without complication',
    nameId: 'Cacar Air (Varisela)',
    synonyms: ['cacar air', 'varicella', 'varisela', 'bintil berair', 'chickenpox'],
  },
  {
    code: 'B02.9',
    name: 'Zoster without complication',
    nameId: 'Herpes Zoster (Cacar Ular)',
    synonyms: ['herpes zoster', 'cacar ular', 'cacar api', 'herpes', 'kulit melepuh sesisi'],
  },
  {
    code: 'B05.9',
    name: 'Measles without complication',
    nameId: 'Campak (Morbili)',
    synonyms: ['campak', 'morbili', 'gabagen', 'measles', 'ruam merah anak'],
  },
  {
    code: 'B35.4',
    name: 'Tinea corporis',
    nameId: 'Kadas / Kurap Tubuh (Tinea Korporis)',
    synonyms: ['kurap', 'kadas', 'tinea', 'jamur kulit', 'tinea corporis', 'gatal melingkar'],
  },
  {
    code: 'B36.0',
    name: 'Pityriasis versicolor',
    nameId: 'Panu (Pitiriasis Versikolor)',
    synonyms: ['panu', 'panuan', 'jamur panu', 'pityriasis versicolor', 'bercak putih gatal'],
  },
  {
    code: 'B86',
    name: 'Scabies',
    nameId: 'Kudis / Gudik (Skabies)',
    synonyms: ['scabies', 'skabies', 'kudis', 'gudik', 'gatal sela jari malam hari', 'gatal sekamar'],
  },
  {
    code: 'B54',
    name: 'Unspecified malaria',
    nameId: 'Malaria',
    synonyms: ['malaria', 'demam menggigil', 'plasmodium', 'anopheles'],
  },
  {
    code: 'A36.9',
    name: 'Diphtheria, unspecified',
    nameId: 'Difteri',
    synonyms: ['difteri', 'diphtheria', 'selaput putih tenggorokan', 'leher bengkak'],
  },
  {
    code: 'A37.9',
    name: 'Whooping cough, unspecified',
    nameId: 'Batuk Rejan (Pertusis / Batuk 100 Hari)',
    synonyms: ['batuk rejan', 'pertusis', 'batuk 100 hari', 'whooping cough'],
  },
  {
    code: 'A35',
    name: 'Other tetanus',
    nameId: 'Tetanus',
    synonyms: ['tetanus', 'kejang kaku', 'trismus', 'rahang terkunci', 'luka paku'],
  },
  {
    code: 'A82.9',
    name: 'Rabies, unspecified',
    nameId: 'Rabies (Penyakit Anjing Gila)',
    synonyms: ['rabies', 'anjing gila', 'gigitan anjing', 'takut air', 'hidrofobia'],
  },

  // Saluran Pernapasan (Respirasi)
  {
    code: 'J06.9',
    name: 'Acute upper respiratory infection, unspecified',
    nameId: 'Infeksi Saluran Pernapasan Atas Akut (ISPA / Batuk Pilek / Flu)',
    synonyms: ['ispa', 'batuk', 'pilek', 'flu', 'common cold', 'influenza', 'batuk pilek', 'demam batuk pilek', 'meriang'],
  },
  {
    code: 'J00',
    name: 'Acute nasopharyngitis [common cold]',
    nameId: 'Nasofaringitis Akut (Pilek / Flu Biasa)',
    synonyms: ['pilek', 'common cold', 'hidung meler', 'hidung tersumbat', 'flu'],
  },
  {
    code: 'J02.9',
    name: 'Acute pharyngitis, unspecified',
    nameId: 'Faringitis Akut (Radang Tenggorokan)',
    synonyms: ['faringitis', 'radang tenggorokan', 'sakit menelan', 'tenggorokan merah', 'nyeri telan', 'pharyngitis'],
  },
  {
    code: 'J03.9',
    name: 'Acute tonsillitis, unspecified',
    nameId: 'Tonsilitis Akut (Amandel)',
    synonyms: ['tonsilitis', 'amandel', 'tonsil bengkak', 'radang amandel', 'tonsillitis'],
  },
  {
    code: 'J01.9',
    name: 'Acute sinusitis, unspecified',
    nameId: 'Sinusitis Akut',
    synonyms: ['sinusitis', 'sinus', 'hidung bau', 'nyeri dahi pipi', 'lendir hijau'],
  },
  {
    code: 'J20.9',
    name: 'Acute bronchitis, unspecified',
    nameId: 'Bronkitis Akut',
    synonyms: ['bronkitis', 'bronchitis', 'batuk dahak kental', 'radang bronkus'],
  },
  {
    code: 'J18.9',
    name: 'Pneumonia, unspecified',
    nameId: 'Pneumonia (Paru-Paru Basah / Radang Paru)',
    synonyms: ['pneumonia', 'paru-paru basah', 'paru basah', 'radang paru', 'sesak napas panas', 'infeksi paru'],
  },
  {
    code: 'J45.9',
    name: 'Asthma, unspecified',
    nameId: 'Asma Bronkial (Sesak Mengi)',
    synonyms: ['asma', 'asthma', 'sesak mengi', 'bengek', 'napas bunyi ngik', 'sesak kambuhan'],
  },
  {
    code: 'J44.9',
    name: 'Chronic obstructive pulmonary disease, unspecified',
    nameId: 'Penyakit Paru Obstruktif Kronis (PPOK)',
    synonyms: ['ppok', 'copd', 'batuk perokok', 'emfisema', 'bronkitis kronis', 'sesak napas kronis'],
  },
  {
    code: 'J30.4',
    name: 'Allergic rhinitis, unspecified',
    nameId: 'Rinitis Alergi',
    synonyms: ['rinitis alergi', 'rhinitis', 'bersin-bersin pagi', 'alergi debu dingin', 'hidung gatal'],
  },

  // Sistem Pencernaan (Gastrointestinal)
  {
    code: 'K29.7',
    name: 'Gastritis, unspecified',
    nameId: 'Gastritis (Sakit Maag / Radang Lambung)',
    synonyms: ['gastritis', 'maag', 'magh', 'sakit maag', 'radang lambung', 'perih ulu hati', 'nyeri lambung', 'asam lambung', 'mual perih'],
  },
  {
    code: 'K30',
    name: 'Dyspepsia',
    nameId: 'Dispepsia (Kembung / Begah / Mual)',
    synonyms: ['dispepsia', 'dyspepsia', 'kembung', 'begah', 'mual muntah', 'gangguan pencernaan', 'perut perih begah'],
  },
  {
    code: 'K21.9',
    name: 'Gastro-oesophageal reflux disease without oesophagitis',
    nameId: 'GERD (Penyakit Asam Lambung Naik / Refluks)',
    synonyms: ['gerd', 'asam lambung naik', 'heartburn', 'dada panas sesak asam', 'refluks lambung', 'gastroesophageal reflux'],
  },
  {
    code: 'K35.9',
    name: 'Acute appendicitis, unspecified',
    nameId: 'Apendisitis Akut (Usus Buntu)',
    synonyms: ['usus buntu', 'apendisitis', 'appendicitis', 'nyeri perut kanan bawah', 'radang usus buntu'],
  },
  {
    code: 'K64.9',
    name: 'Haemorrhoids, unspecified',
    nameId: 'Hemoroid (Wasir / Ambeien)',
    synonyms: ['wasir', 'ambeien', 'hemoroid', 'haemorrhoids', 'bab berdarah benjolan anus', 'bab keluar darah segar'],
  },
  {
    code: 'K40.9',
    name: 'Unilateral inguinal hernia, without obstruction or gangrene',
    nameId: 'Hernia Inguinal (Turun Berok)',
    synonyms: ['hernia', 'turun berok', 'kelingsir', 'benjolan selangkangan', 'hernia inguinalis'],
  },
  {
    code: 'K80.8',
    name: 'Other cholelithiasis',
    nameId: 'Kolelitiasis (Batu Empedu)',
    synonyms: ['batu empedu', 'kolelitiasis', 'cholelithiasis', 'radang kantung empedu', 'nyeri perut kanan atas'],
  },
  {
    code: 'K59.0',
    name: 'Constipation',
    nameId: 'Konstipasi (Sembelit / Susah BAB)',
    synonyms: ['konstipasi', 'sembelit', 'susah bab', 'constipation', 'bab keras'],
  },
  {
    code: 'K02.9',
    name: 'Dental caries, unspecified',
    nameId: 'Karies Gigi (Gigi Berlubang)',
    synonyms: ['gigi berlubang', 'karies gigi', 'sakit gigi', 'dental caries', 'gigi bolong'],
  },
  {
    code: 'K04.0',
    name: 'Pulpitis',
    nameId: 'Pulpitis (Radang Saraf Gigi)',
    synonyms: ['pulpitis', 'sakit gigi nyut-nyutan', 'radang pulpa gigi'],
  },
  {
    code: 'K12.0',
    name: 'Recurrent aphthous stomatitis',
    nameId: 'Stomatitis Aftosa Rekuren (Sariawan)',
    synonyms: ['sariawan', 'stomatitis', 'sariawan lidah bibir', 'aphthous'],
  },

  // Kardiovaskular (Jantung & Pembuluh Darah)
  {
    code: 'I10',
    name: 'Essential (primary) hypertension',
    nameId: 'Hipertensi Esensial (Darah Tinggi)',
    synonyms: ['hipertensi', 'darah tinggi', 'tensi tinggi', 'hypertension', 'tekanan darah tinggi', 'tensi naik', 'sakit kepala tengkuk kaku'],
  },
  {
    code: 'I20.9',
    name: 'Angina pectoris, unspecified',
    nameId: 'Angina Pektoris (Nyeri Dada Jantung)',
    synonyms: ['angina', 'angina pectoris', 'nyeri dada kiri', 'angin duduk', 'jantung koroner', 'dada tertekan'],
  },
  {
    code: 'I21.9',
    name: 'Acute myocardial infarction, unspecified',
    nameId: 'Infark Miokard Akut (Serangan Jantung)',
    synonyms: ['serangan jantung', 'infark miokard', 'ami', 'heart attack', 'koroner akut', 'nyeri dada menjalar ke lengan'],
  },
  {
    code: 'I50.9',
    name: 'Heart failure, unspecified',
    nameId: 'Gagal Jantung (Payah Jantung)',
    synonyms: ['gagal jantung', 'heart failure', 'chf', 'bengkak kaki sesak berbaring', 'payah jantung', 'jantung bengkak'],
  },
  {
    code: 'I49.9',
    name: 'Cardiac arrhythmia, unspecified',
    nameId: 'Aritmia Jantung (Jantung Berdebar / Detak Tak Teratur)',
    synonyms: ['aritmia', 'arrhythmia', 'jantung berdebar', 'palpitasi', 'irama jantung tak teratur'],
  },
  {
    code: 'I64',
    name: 'Stroke, not specified as haemorrhage or infarction',
    nameId: 'Stroke (CVD / Kelumpuhan Saraf Otak)',
    synonyms: ['stroke', 'lumpuh separuh badan', 'bicara pelo', 'bibir miring', 'cvd', 'cva', 'serangan stroke'],
  },
  {
    code: 'I63.9',
    name: 'Cerebral infarction, unspecified',
    nameId: 'Stroke Non-Hemoragik (Stroke Sumbatan / Iskemik)',
    synonyms: ['stroke iskemik', 'stroke sumbatan', 'infark otak', 'snh', 'stroke non hemoragik'],
  },
  {
    code: 'I61.9',
    name: 'Intracerebral haemorrhage, unspecified',
    nameId: 'Stroke Hemoragik (Stroke Pendarahan Otak)',
    synonyms: ['stroke pendarahan', 'stroke hemoragik', 'sh', 'pecah pembuluh darah otak'],
  },
  {
    code: 'I95.9',
    name: 'Hypotension, unspecified',
    nameId: 'Hipotensi (Tekanan Darah Rendah)',
    synonyms: ['hipotensi', 'darah rendah', 'tensi rendah', 'pusing kliyengan tekanan darah drop'],
  },

  // Endokrin, Nutrisi & Metabolik
  {
    code: 'E11.9',
    name: 'Non-insulin-dependent diabetes mellitus without complications',
    nameId: 'Diabetes Melitus Tipe 2 (Kencing Manis)',
    synonyms: ['diabetes', 'kencing manis', 'dm', 'dm tipe 2', 'gula darah tinggi', 'penyakit gula', 't2dm'],
  },
  {
    code: 'E10.9',
    name: 'Insulin-dependent diabetes mellitus without complications',
    nameId: 'Diabetes Melitus Tipe 1',
    synonyms: ['dm tipe 1', 'diabetes tipe 1', 'diabetes insulin'],
  },
  {
    code: 'E78.5',
    name: 'Hyperlipidaemia, unspecified',
    nameId: 'Hiperlipidemia (Kolesterol Tinggi)',
    synonyms: ['kolesterol', 'kolesterol tinggi', 'hiperkolesterol', 'hiperlipidemia', 'lemak darah tinggi', 'trigliserida tinggi'],
  },
  {
    code: 'M10.9',
    name: 'Gout, unspecified',
    nameId: 'Gout (Asam Urat Akut / Nyeri Sendi Jempol Kaki)',
    synonyms: ['asam urat', 'gout', 'nyeri asam urat', 'jempol kaki bengkak merah panas', 'artritis pirai', 'hyperuricemia'],
  },
  {
    code: 'E79.0',
    name: 'Hyperuricaemia without signs of inflammatory arthritis',
    nameId: 'Hiperurisemia (Kadar Asam Urat Darah Tinggi)',
    synonyms: ['asam urat tinggi', 'hiperurisemia', 'cek asam urat tinggi'],
  },
  {
    code: 'E05.9',
    name: 'Thyrotoxicosis, unspecified',
    nameId: 'Hipertiroid (Tiroid Berlebih / Gondok Beracun)',
    synonyms: ['hipertiroid', 'tirotoksikosis', 'gondok beracun', 'mata melotot gemetar kurus', 'tiroid'],
  },
  {
    code: 'E03.9',
    name: 'Hypothyroidism, unspecified',
    nameId: 'Hipotiroid',
    synonyms: ['hipotiroid', 'kurang hormon tiroid', 'cepat lelah gemuk lambat'],
  },
  {
    code: 'E04.9',
    name: 'Nontoxic goitre, unspecified',
    nameId: 'Struma / Gondok Non-Toksik',
    synonyms: ['gondok', 'benjolan leher', 'struma nodusa', 'goiter'],
  },
  {
    code: 'E66.9',
    name: 'Obesity, unspecified',
    nameId: 'Obesitas (Kegemukan)',
    synonyms: ['obesitas', 'kegemukan', 'overweight', 'kelebihan berat badan'],
  },

  // Ginjal & Saluran Kemih (Urologi & Nefrologi)
  {
    code: 'N39.0',
    name: 'Urinary tract infection, site not specified',
    nameId: 'Infeksi Saluran Kemih (ISK / Anyang-Anyangan)',
    synonyms: ['isk', 'anyang-anyangan', 'infeksi saluran kemih', 'kencing perih sakit', 'uti', 'kencing keruh sering'],
  },
  {
    code: 'N20.0',
    name: 'Calculus of kidney',
    nameId: 'Nefrolitiasis (Batu Ginjal)',
    synonyms: ['batu ginjal', 'nefrolitiasis', 'kencing pasir batu', 'nyeri pinggang menjalar'],
  },
  {
    code: 'N20.1',
    name: 'Calculus of ureter',
    nameId: 'Ureterolitiasis (Batu Saluran Kemih / Ureter)',
    synonyms: ['batu ureter', 'kolik ureter', 'batu saluran kencing'],
  },
  {
    code: 'N18.9',
    name: 'Chronic kidney disease, unspecified',
    nameId: 'Penyakit Ginjal Kronis (Gagal Ginjal Kronik / GGK)',
    synonyms: ['gagal ginjal', 'ckd', 'ggk', 'ginjal kronis', 'cuci darah', 'hemodialisa'],
  },
  {
    code: 'N17.9',
    name: 'Acute renal failure, unspecified',
    nameId: 'Gagal Ginjal Akut (GGA / AKI)',
    synonyms: ['gagal ginjal akut', 'aki', 'gga', 'urin tidak keluar mendadak'],
  },
  {
    code: 'N40',
    name: 'Hyperplasia of prostate',
    nameId: 'Hiperplasia Prostat Benigna (BPH / Pembesaran Prostat)',
    synonyms: ['bph', 'prostat', 'pembesaran prostat', 'susah kencing pria lansia', 'pancaran kencing lemah'],
  },

  // Saraf (Neurologi)
  {
    code: 'R51',
    name: 'Headache',
    nameId: 'Sefalgia (Sakit Kepala / Pusing)',
    synonyms: ['sakit kepala', 'pusing', 'headache', 'sefalgia', 'kepala nyut-nyutan'],
  },
  {
    code: 'G43.9',
    name: 'Migraine, unspecified',
    nameId: 'Migrain (Sakit Kepala Sebelah)',
    synonyms: ['migrain', 'migraine', 'sakit kepala sebelah', 'pusing sebelah berdenyut'],
  },
  {
    code: 'R42',
    name: 'Dizziness and giddiness',
    nameId: 'Vertigo / Kliyengan (Pusing Berputar)',
    synonyms: ['vertigo', 'pusing berputar', 'kliyengan', 'tujuh keliling', 'dizziness', 'muter muter', 'pusing muter', 'pusing muter muter', 'kepala muter'],
  },
  {
    code: 'G40.9',
    name: 'Epilepsy, unspecified',
    nameId: 'Epilepsi (Ayan / Kejang Kambuhan)',
    synonyms: ['epilepsi', 'ayan', 'kejang ayan', 'epilepsy', 'fits'],
  },
  {
    code: 'R56.0',
    name: 'Febrile convulsions',
    nameId: 'Kejang Demam (Step pada Anak)',
    synonyms: ['step', 'kejang demam', 'stuip', 'kejang panas anak', 'febrile convulsion', 'kds', 'kdk'],
  },
  {
    code: 'G51.0',
    name: "Bell's palsy",
    nameId: "Bell's Palsy (Kelumpuhan Saraf Wajah Sepihak)",
    synonyms: ["bell's palsy", 'bells palsy', 'wajah miring sebelah bangun tidur', 'kelumpuhan saraf fasialis'],
  },
  {
    code: 'G56.0',
    name: 'Carpal tunnel syndrome',
    nameId: 'Carpal Tunnel Syndrome (CTS / Kesemutan Jari Tangan)',
    synonyms: ['cts', 'carpal tunnel', 'kesemutan jari tangan', 'ba kebas pergelangan tangan'],
  },
  {
    code: 'G62.9',
    name: 'Polyneuropathy, unspecified',
    nameId: 'Neuropati Perifer (Kebas / Kesemutan Kaki Tangan)',
    synonyms: ['neuropati', 'kebas', 'kesemutan', 'kaki mati rasa kesemutan', 'neuropathy'],
  },

  // Kulit & Jaringan Subkutan (Dermatologi)
  {
    code: 'L20.9',
    name: 'Atopic dermatitis, unspecified',
    nameId: 'Dermatitis Atopik (Eksim Alergi)',
    synonyms: ['eksim', 'dermatitis atopik', 'eksim susu', 'kulit kering gatal kemerahan', 'atopic dermatitis'],
  },
  {
    code: 'L23.9',
    name: 'Allergic contact dermatitis, unspecified cause',
    nameId: 'Dermatitis Kontak Alergi (DKA)',
    synonyms: ['dka', 'dermatitis kontak', 'gatal kena sabun deterjen jam tangan', 'alergi kulit'],
  },
  {
    code: 'L24.9',
    name: 'Irritant contact dermatitis, unspecified cause',
    nameId: 'Dermatitis Kontak Iritan (DKI)',
    synonyms: ['dki', 'kulit melepuh perih bahan kimia semen', 'iritasi kulit'],
  },
  {
    code: 'L50.9',
    name: 'Urticaria, unspecified',
    nameId: 'Urtikaria (Biduran / Kalikata / Gatal Bentol)',
    synonyms: ['biduran', 'kalikata', 'urtikaria', 'bentol gatal seluruh badan', 'hives', 'alergi dingin'],
  },
  {
    code: 'L70.0',
    name: 'Acne vulgaris',
    nameId: 'Akne Vulgaris (Jerawat)',
    synonyms: ['jerawat', 'acne', 'komedo', 'jerawat batu bernanah'],
  },
  {
    code: 'L02.9',
    name: 'Cutaneous abscess, furuncle and carbuncle, unspecified',
    nameId: 'Bisul / Abses Kulit (Furunkel / Karbunkel)',
    synonyms: ['bisul', 'abses', 'furunkel', 'udun', 'benjolan merah bernanah sakit'],
  },
  {
    code: 'L03.9',
    name: 'Cellulitis, unspecified',
    nameId: 'Selulitis (Infeksi Jaringan Kulit Akut)',
    synonyms: ['selulitis', 'kulit bengkak merah panas menjalar', 'infeksi kulit dalam'],
  },
  {
    code: 'L40.9',
    name: 'Psoriasis, unspecified',
    nameId: 'Psoriasis (Kulit Bersisik Tebal Perak)',
    synonyms: ['psoriasis', 'kulit bersisik tebal perak mengelupas', 'sisik kulit'],
  },

  // Mata (Oftalmologi)
  {
    code: 'H10.9',
    name: 'Conjunctivitis, unspecified',
    nameId: 'Konjungtivitis (Mata Merah / Belekan)',
    synonyms: ['mata merah', 'konjungtivitis', 'belekan', 'mata gatal berair belek', 'pink eye'],
  },
  {
    code: 'H26.9',
    name: 'Cataract, unspecified',
    nameId: 'Katarak (Lensa Mata Keruh)',
    synonyms: ['katarak', 'cataract', 'pandangan berkabut putih', 'mata tua keruh'],
  },
  {
    code: 'H52.1',
    name: 'Myopia',
    nameId: 'Miopia (Rabun Jauh / Mata Minus)',
    synonyms: ['mata minus', 'miopia', 'rabun jauh', 'tidak bisa lihat jauh'],
  },
  {
    code: 'H52.4',
    name: 'Presbyopia',
    nameId: 'Presbiopia (Mata Tua / Rabun Dekat Lansia)',
    synonyms: ['mata plus', 'presbiopia', 'rabun dekat', 'susah baca tulisan dekat lansia'],
  },
  {
    code: 'H40.9',
    name: 'Glaucoma, unspecified',
    nameId: 'Glaukoma (Tekanan Bola Mata Tinggi)',
    synonyms: ['glaukoma', 'glaucoma', 'tekanan bola mata tinggi', 'mata sakit cekot pandangan menyempit'],
  },
  {
    code: 'H00.0',
    name: 'Hordeolum and other deep inflammation of eyelid',
    nameId: 'Hordeolum (Bintitan / Timbilen)',
    synonyms: ['bintitan', 'timbilen', 'hordeolum', 'benjolan kelopak mata sakit'],
  },

  // Telinga & Hidung (THT)
  {
    code: 'H66.9',
    name: 'Otitis media, unspecified',
    nameId: 'Otitis Media (Infeksi Telinga Tengah / Congek)',
    synonyms: ['otitis media', 'congek', 'curek', 'telinga keluar cairan nanah', 'infeksi telinga tengah', 'omap', 'omsk'],
  },
  {
    code: 'H60.9',
    name: 'Otitis externa, unspecified',
    nameId: 'Otitis Eksterna (Infeksi Liang Telinga Luar)',
    synonyms: ['otitis eksterna', 'liang telinga bengkak sakit', 'korek kuping luka'],
  },
  {
    code: 'H61.2',
    name: 'Impacted cerumen',
    nameId: 'Serumen Prop (Kotoran Telinga Menggumpal / Tersumbat)',
    synonyms: ['serumen', 'kotoran telinga keras tersumbat', 'telinga budeg kotoran', 'ear wax'],
  },
  {
    code: 'R04.0',
    name: 'Epistaxis',
    nameId: 'Epistaksis (Mimisan / Keluar Darah dari Hidung)',
    synonyms: ['mimisan', 'epistaksis', 'hidung berdarah', 'keluar darah hidung'],
  },

  // Otot, Tulang & Sendi (Muskuloskeletal)
  {
    code: 'M54.5',
    name: 'Low back pain',
    nameId: 'Nyeri Punggung Bawah (LBP / Sakit Pinggang)',
    synonyms: ['lbp', 'sakit pinggang', 'low back pain', 'nyeri boyok', 'encok pinggang', 'nyeri punggung bawah'],
  },
  {
    code: 'M54.2',
    name: 'Cervicalgia',
    nameId: 'Servikalgia (Nyeri Leher / Tengkok Kaku)',
    synonyms: ['sakit leher', 'tengkuk kaku', 'servikalgia', 'salah bantal', 'cervical pain'],
  },
  {
    code: 'M13.9',
    name: 'Arthritis, unspecified',
    nameId: 'Artritis (Radang Sendi / Nyeri Sendi)',
    synonyms: ['radang sendi', 'artritis', 'nyeri sendi', 'rematik', 'rheumatism', 'sendi bengkak kaku'],
  },
  {
    code: 'M19.9',
    name: 'Osteoarthritis, unspecified',
    nameId: 'Osteoartritis (OA / Pengapuran Sendi Lutut)',
    synonyms: ['oa', 'osteoartritis', 'pengapuran sendi', 'lutut bunyi gemertak nyeri berjalan', 'sendi lutut aus'],
  },
  {
    code: 'M81.9',
    name: 'Osteoporosis, unspecified',
    nameId: 'Osteoporosis (Pengeroposan Tulang)',
    synonyms: ['osteoporosis', 'tulang keropos', 'pengeroposan tulang'],
  },
  {
    code: 'M79.1',
    name: 'Myalgia',
    nameId: 'Mialgia (Nyeri Otot / Pegal Linu)',
    synonyms: ['mialgia', 'pegal linu', 'nyeri otot', 'badan pegal habis kerja berat', 'myalgia'],
  },
  {
    code: 'M79.2',
    name: 'Neuralgia and neuritis, unspecified',
    nameId: 'Neuralgia (Nyeri Saraf)',
    synonyms: ['neuralgia', 'nyeri saraf', 'nyeri ngilu seperti tersengat listrik'],
  },
  {
    code: 'M51.2',
    name: 'Other specified intervertebral disc displacement',
    nameId: 'HNP (Hernia Nukleus Pulposus / Saraf Terjepit)',
    synonyms: ['hnp', 'saraf terjepit', 'syaraf kejepit', 'nyeri pinggang menjalar ke kaki kesemutan'],
  },

  // Darah & Imunologi
  {
    code: 'D64.9',
    name: 'Anaemia, unspecified',
    nameId: 'Anemia (Kurang Darah / Pucat)',
    synonyms: ['anemia', 'kurang darah', 'hb rendah', 'muka pucat lemas 5l', 'kurang darah lemas'],
  },
  {
    code: 'D50.9',
    name: 'Iron deficiency anaemia, unspecified',
    nameId: 'Anemia Defisiensi Besi (ADB)',
    synonyms: ['anemia defisiensi besi', 'adb', 'kurang zat besi'],
  },
  {
    code: 'D69.6',
    name: 'Thrombocytopenia, unspecified',
    nameId: 'Trombositopenia (Trombosit Rendah)',
    synonyms: ['trombositopenia', 'trombosit rendah', 'mudah memar bintik perdarahan'],
  },

  // Kebidanan & Kandungan (Obstetri & Ginekologi)
  {
    code: 'Z34.9',
    name: 'Supervision of normal pregnancy, unspecified',
    nameId: 'Kontrol Kehamilan Normal (Pemeriksaan ANC)',
    synonyms: ['anc', 'kontrol hamil', 'periksa kandungan hamil normal', 'antenatal care', 'cek usg hamil'],
  },
  {
    code: 'O21.0',
    name: 'Mild hyperemesis gravidarum',
    nameId: 'Hiperemesis Gravidarum (Mual Muntah Berlebih Hamil)',
    synonyms: ['hiperemesis gravidarum', 'mual muntah hamil', 'morning sickness berat', 'mabuk hamil'],
  },
  {
    code: 'O14.9',
    name: 'Pre-eclampsia, unspecified',
    nameId: 'Preeklampsia (Darah Tinggi Kehamilan / Keracunan Kehamilan)',
    synonyms: ['preeklampsia', 'pe', 'peb', 'darah tinggi hamil', 'kaki bengkak protein urin hamil'],
  },
  {
    code: 'O06.9',
    name: 'Unspecified abortion, complete or unspecified, without complication',
    nameId: 'Abortus (Keguguran)',
    synonyms: ['keguguran', 'abortus', 'flek pendarahan hamil muda', 'keluar gumpalan darah hamil'],
  },
  {
    code: 'N94.6',
    name: 'Dysmenorrhoea, unspecified',
    nameId: 'Dismenore (Nyeri Haid / Kram Menstruasi)',
    synonyms: ['dismenore', 'nyeri haid', 'sakit perut haid', 'kram datang bulan', 'dysmenorrhea'],
  },
  {
    code: 'N76.0',
    name: 'Acute vaginitis',
    nameId: 'Vaginitis Akut (Keputihan Patologis / Gatal Berbau)',
    synonyms: ['keputihan', 'fluor albus', 'vaginitis', 'keputihan gatal bau amis kehijauan'],
  },

  // Cedera, Luka & Keracunan (Trauma & Gawat Darurat)
  {
    code: 'T14.1',
    name: 'Open wound of unspecified body region',
    nameId: 'Vulnus Laceratum (Luka Robek / Terbuka)',
    synonyms: ['luka robek', 'vulnus laceratum', 'luka jahitan', 'luka kena pisau pecahan kaca', 'open wound'],
  },
  {
    code: 'T14.0',
    name: 'Superficial injury of unspecified body region',
    nameId: 'Vulnus Excoriatum (Luka Lecet / Gores)',
    synonyms: ['luka lecet', 'vulnus excoriatum', 'luka gesek aspal jatuh motor', 'luka gores'],
  },
  {
    code: 'T14.2',
    name: 'Fracture of unspecified body region',
    nameId: 'Fraktur (Patah Tulang)',
    synonyms: ['fraktur', 'patah tulang', 'fracture', 'tulang retak patah kecelakaan'],
  },
  {
    code: 'T14.3',
    name: 'Dislocation, sprain and strain of unspecified body region',
    nameId: 'Sprain / Keseleo / Terkilir',
    synonyms: ['keseleo', 'terkilir', 'sprain', 'engkel bengkak terkilir', 'urat ketarik'],
  },
  {
    code: 'T30.0',
    name: 'Burn of unspecified body region, unspecified degree',
    nameId: 'Combustio (Luka Bakar / Melepuh Air Panas)',
    synonyms: ['luka bakar', 'combustio', 'terkena knalpot panas', 'melepuh air mendidih minyak panas'],
  },
  {
    code: 'S09.9',
    name: 'Unspecified injury of head',
    nameId: 'Cedera Kepala Ringan (CKR / Trauma Kepala)',
    synonyms: ['cedera kepala', 'ckr', 'trauma kepala', 'kepala terbentur benjol pusing mual muntah', 'gegar otak ringan'],
  },
  {
    code: 'T62.9',
    name: 'Toxic effect of unspecified noxious substance eaten as food',
    nameId: 'Keracunan Makanan (Intoksikasi Makanan)',
    synonyms: ['keracunan makanan', 'intoksikasi', 'mual muntah diare habis makan hajatan'],
  },
  {
    code: 'T63.0',
    name: 'Snake venom',
    nameId: 'Snake Bite (Gigitan Ular Berbisa)',
    synonyms: ['gigitan ular', 'snake bite', 'dipatok ular', 'luka taring bengkak membiru'],
  },
  {
    code: 'T78.2',
    name: 'Anaphylactic shock, unspecified',
    nameId: 'Syok Anafilaktik (Reaksi Alergi Berat Mengancam Jiwa)',
    synonyms: ['syok anafilaktik', 'alergi berat obat antibiotik udang', 'sesak napas tensi drop pingsan'],
  },

  // Gejala Umum & Lainnya
  {
    code: 'R50.9',
    name: 'Fever, unspecified',
    nameId: 'Febris (Demam Tanpa Penyebab Jelas / Panas Badan)',
    synonyms: ['febris', 'demam', 'panas', 'suhu badan tinggi', 'meriang panas tinggi', 'fever'],
  },
  {
    code: 'R53',
    name: 'Malaise and fatigue',
    nameId: 'Malaise / Fatigue (Badan Lemas / Kelelahan)',
    synonyms: ['lemas', 'fatigue', 'malaise', 'tidak bertenaga', 'capek lelah'],
  },
  {
    code: 'R11',
    name: 'Nausea and vomiting',
    nameId: 'Nausea dan Vomiting (Mual dan Muntah)',
    synonyms: ['mual', 'muntah', 'nausea', 'vomiting', 'mual muntah'],
  },
  {
    code: 'F41.9',
    name: 'Anxiety disorder, unspecified',
    nameId: 'Gangguan Ansietas (Gangguan Kecemasan / Cemas Berlebih)',
    synonyms: ['anxiety', 'cemas', 'ansietas', 'gangguan cemas panik', 'gelisah berdebar takut'],
  },
  {
    code: 'F32.9',
    name: 'Depressive episode, unspecified',
    nameId: 'Episode Depresif (Depresi)',
    synonyms: ['depresi', 'depression', 'murung hilang minat sedih berkepanjangan'],
  },
  {
    code: 'G47.0',
    name: 'Disorders of initiating and maintaining sleep [insomnias]',
    nameId: 'Insomnia (Susah Tidur)',
    synonyms: ['insomnia', 'susah tidur', 'sulit tidur malam'],
  },
]

const STOP_WORDS = new Set([
  'pasien', 'mengeluh', 'keluhan', 'dok', 'dokter', 'tolong', 'sudah', 'sejak', 'kemarin', 'hari',
  'dan', 'di', 'ke', 'dari', 'yang', 'ini', 'itu', 'dengan', 'untuk', 'pada', 'adalah', 'merasa',
  'terasa', 'ada', 'mau', 'bisa', 'juga', 'saat', 'ketika', 'kalau', 'bila', 'sering', 'terus',
  'selalu', 'badan', 'tubuh', 'kondisi', 'tampak', 'pemeriksaan', 'anamnesis', 'tanda', 'vital',
])

export function searchIcd10(query: string, limit = 12): Icd10Item[] {
  const cleanQuery = query.trim().toLowerCase()
  if (!cleanQuery) {
    return ICD10_DATASET.slice(0, limit)
  }

  // Tokenize query words
  const rawTokens = cleanQuery
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)

  const contentTokens = rawTokens.filter((w) => !STOP_WORDS.has(w))
  const tokensToUse = contentTokens.length > 0 ? contentTokens : rawTokens

  const results: { item: Icd10Item; score: number }[] = []

  for (const item of ICD10_DATASET) {
    const code = item.code.toLowerCase()
    const nameEn = item.name.toLowerCase()
    const nameId = item.nameId.toLowerCase()
    const synonyms = item.synonyms.map((s) => s.toLowerCase())

    let score = 0

    // 1. Direct code exact / prefix
    if (code === cleanQuery) {
      score += 150
    } else if (code.startsWith(cleanQuery)) {
      score += 100
    } else if (code.includes(cleanQuery)) {
      score += 60
    }

    // 2. Full phrase containment in name or synonyms
    if (nameId === cleanQuery || nameEn === cleanQuery) {
      score += 120
    } else if (cleanQuery.includes(nameId) || cleanQuery.includes(nameEn)) {
      score += 90
    } else if (nameId.includes(cleanQuery) || nameEn.includes(cleanQuery)) {
      score += 70
    }

    for (const syn of synonyms) {
      if (syn === cleanQuery) {
        score += 110
      } else if (syn.length > 3 && cleanQuery.includes(syn)) {
        // Query contains whole synonym phrase (e.g. "tujuh keliling", "buang air besar cair")
        score += 85 + syn.length
      } else if (syn.length <= 3) {
        // For short abbreviations like 'dm', 'tb', 'ge', check discrete word match
        const queryWords = cleanQuery.split(/[\s,()/-]+/)
        if (queryWords.includes(syn)) {
          score += 90
        }
      } else if (syn.includes(cleanQuery)) {
        score += 65
      }
    }

    // 3. Multi-token word overlap matching
    let tokenMatches = 0
    const targetCorpus = `${code} ${nameEn} ${nameId} ${synonyms.join(' ')}`.toLowerCase()

    for (const token of tokensToUse) {
      if (targetCorpus.includes(token)) {
        tokenMatches += 1
        score += 20
        // Extra boost if token matches a discrete word
        const words = targetCorpus.split(/[\s,()/-]+/)
        if (words.includes(token)) {
          score += 15
        }
      }
    }

    // Bonus for matching multiple tokens
    if (tokensToUse.length > 1 && tokenMatches > 1) {
      score += tokenMatches * 20
    }

    if (score > 0) {
      results.push({ item, score })
    }
  }

  results.sort((a, b) => b.score - a.score)
  return results.slice(0, limit).map((r) => r.item)
}
