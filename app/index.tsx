import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import ProductSelector from './ProductSelector';

interface MPASImage {
  id: string;
  url: string;
  timestamp: string;
  type: string;
  region: string;
}

const BASE_URL = 'https://rapidrefresh.noaa.gov/hrrr/MPAS/';
const IMAGE_TYPES = [
  'cape_sfc',
  'cin_sfc',
  'cref',
  'dpt_2m',
  'gust_sfc',
  'hgt_500',
  'hgt_700',
  'hgt_850',
  'lcl_sfc',
  'lfc_sfc',
  'pwat',
  'rh_700',
  'rh_850',
  'tmp_2m',
  'tmp_500',
  'tmp_700',
  'tmp_850',
  'uh_25',
  'uh_03',
  'wspd_10m',
  'wspd_80m',
];
const REGIONS = ['conus', 'alaska', 'hawaii', 'prico'];
const HOURS = Array.from({ length: 17 }, (_, index) =>
  (index * 3).toString().padStart(2, '0')
);

function getToday(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

function generateImageList(date: string): MPASImage[] {
  const images: MPASImage[] = [];

  for (const region of REGIONS) {
    for (const type of IMAGE_TYPES) {
      for (const hour of HOURS) {
        const id = `${region}_${type}_${date}_${hour}`;
        images.push({
          id,
          url: `${BASE_URL}${region}/${type}/${date}/${type}_${region}_${date}_${hour}.png`,
          timestamp: `${date} ${hour}:00Z`,
          type,
          region,
        });
      }
    }
  }
  return images;
}

export default function GalleryScreen() {
  const { width } = useWindowDimensions();
  const [images, setImages] = useState<MPASImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState('conus');
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(getToday);
  const [selectedHour, setSelectedHour] = useState<string | null>(null);
  const [selectorVisible, setSelectorVisible] = useState(false);

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const allImages = generateImageList(selectedDate);
      setImages(
        allImages.filter(
          image =>
            image.region === selectedRegion &&
            (!selectedType || image.type === selectedType) &&
            (!selectedHour || image.timestamp.endsWith(`${selectedHour}:00Z`))
        )
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, selectedHour, selectedRegion, selectedType]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const onRefresh = () => {
    setRefreshing(true);
    loadImages();
  };

  const columns = Math.max(1, Math.min(5, Math.floor((width - 48) / 300)));
  const galleryWidth = Math.min(width, 1480);
  const itemWidth = (galleryWidth - 32 - (columns - 1) * 16) / columns;
  const dateLabel = useMemo(
    () =>
      new Date(
        `${selectedDate.slice(0, 4)}-${selectedDate.slice(4, 6)}-${selectedDate.slice(6, 8)}T00:00:00`
      ).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    [selectedDate]
  );

  const renderItem = ({ item }: { item: MPASImage }) => (
    <TouchableOpacity
      style={[styles.item, { width: itemWidth }]}
      onPress={() => router.push({ pathname: 'detail', params: { image: JSON.stringify(item) } })}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${item.type} forecast, ${item.timestamp}`}
    >
      <View style={styles.imageContainer}>
        <ExpoImage
          source={{ uri: item.url }}
          style={styles.thumbnail}
          contentFit="cover"
          transition={200}
        />
        <View style={styles.overlay}>
          <Text style={styles.typeLabel}>{item.type.replaceAll('_', ' ')}</Text>
          <Text style={styles.timeLabel}>{item.timestamp.slice(-6)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.headerGradient}>
        <View style={[styles.headerContent, { maxWidth: galleryWidth }]}>
          <View style={styles.brand}>
            <Text style={styles.eyebrow}>NOAA RAPID REFRESH</Text>
            <Text style={styles.title}>HRRR MPAS Viewer</Text>
            <Text style={styles.subtitle}>Explore forecast maps by region, variable, and hour.</Text>
          </View>
          <TouchableOpacity
            style={styles.productButton}
            onPress={() => setSelectorVisible(true)}
            accessibilityRole="button"
          >
            <Text style={styles.productButtonLabel}>Choose forecast</Text>
            <Text style={styles.productButtonValue}>
              {selectedType ? selectedType.toUpperCase() : 'All variables'} · {dateLabel}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.filters, { maxWidth: galleryWidth }]}>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Region</Text>
            <View style={styles.filterButtons}>
              {REGIONS.map(region => (
                <TouchableOpacity
                  key={region}
                  style={[styles.filterButton, selectedRegion === region && styles.filterButtonActive]}
                  onPress={() => setSelectedRegion(region)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedRegion === region }}
                >
                  <Text style={[styles.filterButtonText, selectedRegion === region && styles.filterButtonTextActive]}>
                    {region === 'prico' ? 'PUERTO RICO' : region.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Forecast hour (UTC)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourButtons}>
              <TouchableOpacity
                style={[styles.hourButton, selectedHour === null && styles.filterButtonActive]}
                onPress={() => setSelectedHour(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedHour === null }}
              >
                <Text style={[styles.hourButtonText, selectedHour === null && styles.filterButtonTextActive]}>
                  ALL
                </Text>
              </TouchableOpacity>
              {HOURS.map(hour => (
                <TouchableOpacity
                  key={hour}
                  style={[styles.hourButton, selectedHour === hour && styles.filterButtonActive]}
                  onPress={() => setSelectedHour(hour)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedHour === hour }}
                >
                  <Text style={[styles.hourButtonText, selectedHour === hour && styles.filterButtonTextActive]}>
                    F{hour}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </LinearGradient>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        key={columns}
        data={images}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.column : undefined}
        contentContainerStyle={[styles.listContent, { maxWidth: galleryWidth }]}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          loading ? null : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No forecasts to show</Text>
              <Text style={styles.emptyText}>Try another region, variable, or forecast hour.</Text>
            </View>
          )
        }
        ListFooterComponent={loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color="#00d4ff" />
            <Text style={styles.loadingText}>Updating forecasts...</Text>
          </View>
        ) : null}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#00d4ff']}
            progressBackgroundColor="#1a1a2e"
          />
        }
      />
      {loading && images.length === 0 && (
        <View style={styles.initialLoading}>
          <ActivityIndicator size="large" color="#00d4ff" />
          <Text style={styles.loadingText}>Loading MPAS data...</Text>
        </View>
      )}
      <ProductSelector
        visible={selectorVisible}
        onClose={() => setSelectorVisible(false)}
        initialConfig={{
          date: selectedDate,
          hour: selectedHour || '00',
          variable: selectedType || 'cref',
          region: selectedRegion,
        }}
        onSelect={config => {
          setSelectedDate(config.date);
          setSelectedHour(config.hour);
          setSelectedType(config.variable);
          setSelectedRegion(config.region);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a192f',
  },
  header: {
    paddingBottom: 16,
  },
  headerGradient: {
    paddingTop: 32,
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 20,
    marginBottom: 24,
  },
  brand: {
    flex: 1,
    minWidth: 250,
  },
  eyebrow: {
    fontSize: 11,
    color: '#00d4ff',
    letterSpacing: 2,
    fontWeight: '700',
    marginBottom: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: '#aab6d3',
    marginTop: 5,
  },
  productButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#112240',
    borderWidth: 1,
    borderColor: '#315075',
    minWidth: 220,
  },
  productButtonLabel: {
    color: '#00d4ff',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  productButtonValue: {
    color: '#fff',
    marginTop: 5,
    fontSize: 13,
  },
  filters: {
    width: '100%',
    alignSelf: 'center',
    gap: 18,
  },
  filterGroup: {
    gap: 8,
  },
  filterLabel: {
    fontSize: 11,
    color: '#8892b0',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
  },
  filterButtonActive: {
    backgroundColor: '#00d4ff',
    borderColor: '#00d4ff',
  },
  filterButtonText: {
    fontSize: 11,
    color: '#aab6d3',
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: '#0a192f',
  },
  hourButtons: {
    gap: 8,
    paddingRight: 8,
  },
  hourButton: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#233554',
    backgroundColor: '#112240',
  },
  hourButtonText: {
    fontSize: 11,
    color: '#aab6d3',
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  listContent: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
  },
  column: {
    gap: 16,
  },
  item: {
    marginBottom: 16,
  },
  imageContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#112240',
    aspectRatio: 1.15,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#233554',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
    backgroundColor: 'rgba(10, 25, 47, 0.9)',
  },
  typeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00d4ff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeLabel: {
    fontSize: 11,
    color: '#aab6d3',
    marginTop: 3,
  },
  initialLoading: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0a192f',
    gap: 12,
  },
  loadingState: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 20,
  },
  loadingText: {
    color: '#00d4ff',
    fontSize: 14,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: '#112240',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#233554',
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    color: '#aab6d3',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
});
