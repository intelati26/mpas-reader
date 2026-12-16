import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  Platform,
  Keyboard,
  Image as RNImage,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

interface ProductSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (config: ProductConfig) => void;
  initialConfig?: Partial<ProductConfig>;
}

interface ProductConfig {
  date: string; // YYYYMMDD
  hour: string; // HH
  variable: string;
  region: string;
}

const REGIONS = [
  { id: 'conus', label: 'CONUS', desc: 'Continental US' },
  { id: 'alaska', label: 'Alaska', desc: 'Alaska region' },
  { id: 'hawaii', label: 'Hawaii', desc: 'Hawaii region' },
  { id: 'prico', label: 'Puerto Rico', desc: 'Puerto Rico / USVI' },
];

const VARIABLE_CATEGORIES = {
  'Temperature': ['tmp_2m', 'tmp_850', 'tmp_700', 'tmp_500'],
  'Moisture': ['dpt_2m', 'rh_850', 'rh_700', 'pwat'],
  'Wind': ['wspd_10m', 'wspd_80m', 'gust_sfc'],
  'Instability': ['cape_sfc', 'cin_sfc', 'lcl_sfc', 'lfc_sfc'],
  'Composite': ['cref', 'uh_03', 'uh_25'],
  'Heights': ['hgt_850', 'hgt_700', 'hgt_500'],
};

const VARIABLE_LABELS: Record<string, string> = {
  tmp_2m: '2m Temperature',
  tmp_850: '850mb Temperature',
  tmp_700: '700mb Temperature',
  tmp_500: '500mb Temperature',
  dpt_2m: '2m Dewpoint',
  rh_850: '850mb Rel. Humidity',
  rh_700: '700mb Rel. Humidity',
  pwat: 'Precipitable Water',
  wspd_10m: '10m Wind Speed',
  wspd_80m: '80m Wind Speed',
  gust_sfc: 'Surface Wind Gust',
  cape_sfc: 'Surface CAPE',
  cin_sfc: 'Surface CIN',
  lcl_sfc: 'Surface LCL',
  lfc_sfc: 'Surface LFC',
  cref: 'Composite Reflectivity',
  uh_03: '0-3km Updraft Helicity',
  uh_25: '0-2.5km Updraft Helicity',
  hgt_850: '850mb Height',
  hgt_700: '700mb Height',
  hgt_500: '500mb Height',
};

function getAvailableDates(): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().split('T')[0].replace(/-/g, ''));
  }
  return dates;
}

function getAvailableHours(): string[] {
  return Array.from({ length: 17 }, (_, i) => (i * 3).toString().padStart(2, '0'));
}

export default function ProductSelector({
  visible,
  onClose,
  onSelect,
  initialConfig,
}: ProductSelectorProps) {
  const [selectedDate, setSelectedDate] = useState<string>(
    initialConfig?.date || getAvailableDates()[0]
  );
  const [selectedHour, setSelectedHour] = useState<string>(
    initialConfig?.hour || '00'
  );
  const [selectedVariable, setSelectedVariable] = useState<string>(
    initialConfig?.variable || 'cref'
  );
  const [selectedRegion, setSelectedRegion] = useState<string>(
    initialConfig?.region || 'conus'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Composite');
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const availableDates = useMemo(() => getAvailableDates(), []);
  const availableHours = useMemo(() => getAvailableHours(), []);

  useEffect(() => {
    if (!visible) return;
    setSelectedDate(initialConfig?.date || getAvailableDates()[0]);
    setSelectedHour(initialConfig?.hour || '00');
    setSelectedVariable(initialConfig?.variable || 'cref');
    setSelectedRegion(initialConfig?.region || 'conus');
    setSearchQuery('');
    setValidationError(null);
  }, [
    visible,
    initialConfig?.date,
    initialConfig?.hour,
    initialConfig?.variable,
    initialConfig?.region,
  ]);

  const filteredVariables = useMemo(() => {
    if (!searchQuery) return VARIABLE_CATEGORIES;
    const query = searchQuery.toLowerCase();
    const filtered: Record<string, string[]> = {};
    for (const [cat, vars] of Object.entries(VARIABLE_CATEGORIES)) {
      const matches = vars.filter(v =>
        v.toLowerCase().includes(query) ||
        VARIABLE_LABELS[v].toLowerCase().includes(query)
      );
      if (matches.length) filtered[cat] = matches;
    }
    return filtered;
  }, [searchQuery]);

  const validateImage = useCallback(async (config: ProductConfig) => {
    setValidating(true);
    setValidationError(null);
    const url = `https://rapidrefresh.noaa.gov/hrrr/MPAS/${config.region}/${config.variable}/${config.date}/${config.variable}_${config.region}_${config.date}_${config.hour}.png`;
    try {
      if (Platform.OS === 'web') {
        await new Promise<void>((resolve, reject) => {
          const image = new window.Image();
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('Image not found'));
          image.src = url;
        });
      } else {
        await new Promise<void>((resolve, reject) => {
          RNImage.getSize(url, () => resolve(), reject);
        });
      }
      return true;
    } catch {
      setValidationError('Image not found for this combination');
      return false;
    } finally {
      setValidating(false);
    }
  }, []);

  const handleConfirm = async () => {
    const config: ProductConfig = {
      date: selectedDate,
      hour: selectedHour,
      variable: selectedVariable,
      region: selectedRegion,
    };
    const valid = await validateImage(config);
    if (valid) {
      onSelect(config);
      onClose();
    }
  };

  const formatDateLabel = (dateStr: string) => {
    const year = dateStr.slice(0, 4);
    const month = dateStr.slice(4, 6);
    const day = dateStr.slice(6, 8);
    const d = new Date(`${year}-${month}-${day}`);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableOpacity style={styles.backdrop} onPress={onClose} accessible={false} />
      <View style={styles.modalContainer}>
        <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.modalGradient}>
          <View style={styles.header}>
            <Text style={styles.title}>Select Product</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>DATE</Text>
              <View style={styles.datePicker}>
                {availableDates.map(date => (
                  <TouchableOpacity
                    key={date}
                    style={[
                      styles.dateButton,
                      selectedDate === date && styles.dateButtonActive,
                    ]}
                    onPress={() => setSelectedDate(date)}
                  >
                    <Text style={[
                      styles.dateButtonText,
                      selectedDate === date && styles.dateButtonTextActive,
                    ]}>
                      {formatDateLabel(date)}
                    </Text>
                    <Text style={[
                      styles.dateButtonSub,
                      selectedDate === date && styles.dateButtonTextActive,
                    ]}>
                      {date}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>FORECAST HOUR</Text>
              <View style={styles.hourPicker}>
                {availableHours.map(hour => (
                  <TouchableOpacity
                    key={hour}
                    style={[
                      styles.hourButton,
                      selectedHour === hour && styles.hourButtonActive,
                    ]}
                    onPress={() => setSelectedHour(hour)}
                  >
                    <Text style={[
                      styles.hourButtonText,
                      selectedHour === hour && styles.hourButtonTextActive,
                    ]}>
                      F{hour}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>REGION</Text>
              <View style={styles.regionPicker}>
                {REGIONS.map(region => (
                  <TouchableOpacity
                    key={region.id}
                    style={[
                      styles.regionButton,
                      selectedRegion === region.id && styles.regionButtonActive,
                    ]}
                    onPress={() => setSelectedRegion(region.id)}
                  >
                    <Text style={[
                      styles.regionButtonLabel,
                      selectedRegion === region.id && styles.regionButtonTextActive,
                    ]}>
                      {region.label}
                    </Text>
                    <Text style={[
                      styles.regionButtonDesc,
                      selectedRegion === region.id && styles.regionButtonTextActive,
                    ]}>
                      {region.desc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.variableHeader}>
                <Text style={styles.sectionLabel}>VARIABLE</Text>
                <View style={styles.searchWrapper}>
                  <Ionicons name="search" size={20} color="#8892b0" style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search variables..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholderTextColor="#4a5a7a"
                    onFocus={() => Keyboard.dismiss()}
                  />
                </View>
              </View>
              {Object.entries(filteredVariables).map(([category, variables]) => (
                <View key={category} style={styles.variableCategory}>
                  <TouchableOpacity
                    style={styles.categoryHeader}
                    onPress={() => setExpandedCategory(
                      expandedCategory === category ? null : category
                    )}
                  >
                    <Text style={styles.categoryTitle}>{category}</Text>
                    <Ionicons
                      name={expandedCategory === category ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color="#8892b0"
                    />
                    <Text style={styles.categoryCount}>{variables.length}</Text>
                  </TouchableOpacity>
                  {expandedCategory === category && (
                    <View style={styles.variableGrid}>
                      {variables.map(variable => (
                        <TouchableOpacity
                          key={variable}
                          style={[
                            styles.variableButton,
                            selectedVariable === variable && styles.variableButtonActive,
                          ]}
                          onPress={() => {
                            setSelectedVariable(variable);
                            setExpandedCategory(null);
                          }}
                        >
                          <Text style={[
                            styles.variableButtonCode,
                            selectedVariable === variable && styles.variableButtonTextActive,
                          ]}>
                            {variable}
                          </Text>
                          <Text style={[
                            styles.variableButtonLabel,
                            selectedVariable === variable && styles.variableButtonTextActive,
                          ]}>
                            {VARIABLE_LABELS[variable]}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </View>

            {validationError && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={20} color="#ff6b6b" />
                <Text style={styles.errorText}>{validationError}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={validating}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.confirmButton,
                validating && styles.confirmButtonDisabled,
              ]}
              onPress={handleConfirm}
              disabled={validating}
            >
              {validating ? (
                <ActivityIndicator size="small" color="#0a192f" />
              ) : (
                <Text style={styles.confirmButtonText}>Load Image</Text>
              )}
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: 0,
  },
  modalGradient: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#233554',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    padding: 20,
    paddingBottom: 0,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 11,
    color: '#8892b0',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  variableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  searchWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
    backgroundColor: '#112240',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#233554',
    paddingHorizontal: 12,
    maxWidth: 280,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 40,
    color: '#fff',
    fontSize: 14,
  },
  datePicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
    minWidth: 90,
    alignItems: 'center',
  },
  dateButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#00d4ff',
  },
  dateButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  dateButtonTextActive: {
    color: '#0a192f',
  },
  dateButtonSub: {
    fontSize: 10,
    color: '#8892b0',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  hourPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  hourButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
  },
  hourButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#00d4ff',
  },
  hourButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8892b0',
    fontFamily: 'monospace',
  },
  hourButtonTextActive: {
    color: '#0a192f',
  },
  regionPicker: {
    gap: 8,
  },
  regionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
  },
  regionButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#00d4ff',
  },
  regionButtonLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  regionButtonDesc: {
    fontSize: 12,
    color: '#8892b0',
  },
  regionButtonTextActive: {
    color: '#0a192f',
  },
  variableCategory: {
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
    overflow: 'hidden',
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  categoryCount: {
    fontSize: 12,
    color: '#8892b0',
    marginRight: 8,
  },
  variableGrid: {
    padding: 12,
    paddingTop: 0,
    gap: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  variableButton: {
    flex: 1,
    minWidth: 140,
    maxWidth: '48%',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#0a192f',
  },
  variableButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#00d4ff',
  },
  variableButtonCode: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00d4ff',
    fontFamily: 'monospace',
    marginBottom: 2,
  },
  variableButtonLabel: {
    fontSize: 11,
    color: '#8892b0',
  },
  variableButtonTextActive: {
    color: '#0a192f',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255,107,107,0.15)',
    borderWidth: 1,
    borderColor: '#ff6b6b',
    marginTop: 12,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 13,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: '#233554',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8892b0',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#00d4ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0a192f',
  },
});