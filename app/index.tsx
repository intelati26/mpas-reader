import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet, Image, Dimensions } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ITEM_SIZE = (SCREEN_WIDTH - 48) / 2;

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

function generateImageList(): MPASImage[] {
  const images: MPASImage[] = [];
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
  
  for (const region of REGIONS) {
    for (const type of IMAGE_TYPES) {
      for (let hour = 0; hour <= 48; hour += 3) {
        const hourStr = hour.toString().padStart(2, '0');
        const id = `${region}_${type}_${dateStr}_${hourStr}`;
        const url = `${BASE_URL}${region}/${type}/${dateStr}/${type}_${region}_${dateStr}_${hourStr}.png`;
        images.push({
          id,
          url,
          timestamp: `${dateStr} ${hourStr}:00Z`,
          type,
          region,
        });
      }
    }
  }
  return images;
}

export default function GalleryScreen() {
  const [images, setImages] = useState<MPASImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState('conus');
  const [selectedType, setSelectedType] = useState<string | null>(null);

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const allImages = generateImageList();
      let filtered = allImages.filter(img => img.region === selectedRegion);
      if (selectedType) {
        filtered = filtered.filter(img => img.type === selectedType);
      }
      setImages(filtered);
    } catch (error) {
      console.error('Failed to load images:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedRegion, selectedType]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const onRefresh = () => {
    setRefreshing(true);
    loadImages();
  };

  const renderItem = ({ item }: { item: MPASImage }) => (
    <TouchableOpacity
      style={styles.item}
      onPress={() => router.push({ pathname: 'detail', params: { image: JSON.stringify(item) } })}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        <ExpoImage
          source={{ uri: item.url }}
          style={styles.thumbnail}
          contentFit="cover"
          transition={200}
          placeholder={styles.placeholder}
        />
        <View style={styles.overlay}>
          <Text style={styles.typeLabel}>{item.type}</Text>
          <Text style={styles.timeLabel}>{item.timestamp}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.headerGradient}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>HRRR MPAS Viewer</Text>
          <Text style={styles.subtitle}>NOAA Rapid Refresh</Text>
        </View>
        <View style={styles.filters}>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Region</Text>
            <View style={styles.filterButtons}>
              {REGIONS.map(region => (
                <TouchableOpacity
                  key={region}
                  style={[
                    styles.filterButton,
                    selectedRegion === region && styles.filterButtonActive
                  ]}
                  onPress={() => setSelectedRegion(region)}
                >
                  <Text style={[
                    styles.filterButtonText,
                    selectedRegion === region && styles.filterButtonTextActive
                  ]}>
                    {region.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Variable</Text>
            <View style={styles.filterButtons}>
              <TouchableOpacity
                style={[
                  styles.filterButton,
                  !selectedType && styles.filterButtonActive
                ]}
                onPress={() => setSelectedType(null)}
              >
                <Text style={[
                  styles.filterButtonText,
                  !selectedType && styles.filterButtonTextActive
                ]}>
                  All
                </Text>
              </TouchableOpacity>
              {IMAGE_TYPES.slice(0, 8).map(type => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.filterButton,
                    selectedType === type && styles.filterButtonActive
                  ]}
                  onPress={() => setSelectedType(type)}
                >
                  <Text style={[
                    styles.filterButtonText,
                    selectedType === type && styles.filterButtonTextActive
                  ]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </LinearGradient>
    </View>
  );

  if (loading && images.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00d4ff" />
        <Text style={styles.loadingText}>Loading MPAS data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      <FlatList
        data={images}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#00d4ff']}
            progressBackgroundColor="#1a1a2e"
          />
        }
        ListHeaderComponent={() => <View style={styles.listHeader} />}
        ListFooterComponent={() => <View style={styles.listFooter} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    color: '#00d4ff',
    fontSize: 16,
  },
  header: {
    paddingBottom: 16,
  },
  headerGradient: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: '#00d4ff',
    marginTop: 4,
    letterSpacing: 2,
  },
  filters: {
    gap: 16,
  },
  filterGroup: {
    gap: 8,
  },
  filterLabel: {
    fontSize: 12,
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
    paddingVertical: 6,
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
    color: '#8892b0',
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: '#0a192f',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  listHeader: {
    height: 8,
  },
  listFooter: {
    height: 8,
  },
  item: {
    width: ITEM_SIZE,
    marginBottom: 16,
  },
  imageContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#112240',
    aspectRatio: 1,
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#112240',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(10, 25, 47, 0.9)',
  },
  typeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00d4ff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeLabel: {
    fontSize: 10,
    color: '#8892b0',
    marginTop: 2,
  },
});
