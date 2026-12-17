import { useEffect, useState, useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet, Dimensions, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import {
  DEFAULT_DOMAIN,
  DEFAULT_MODEL,
  DOMAINS,
  fetchCatalog,
  fetchModels,
  formatRun,
  imageUrl,
  probeHours,
  findRunWithImages,
  waitForImageTurn,
  type MPASCatalog,
  type MPASModel,
} from '../lib/mpas';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ITEM_SIZE = (SCREEN_WIDTH - 48) / 2;

interface MPASImage {
  id: string;
  url: string;
  timestamp: string;
  type: string;
  region: string;
}

function Thumb({ url }: { url: string }) {
  const [uri, setUri] = useState<string | null>(Platform.OS === 'web' ? url : null);
  const [release, setRelease] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ctl = new AbortController();
    waitForImageTurn(ctl.signal)
      .then(done => {
        setRelease(() => done);
        setUri(url);
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [url]);
  const finish = () => release?.();
  return (
    <ExpoImage
      source={uri ? { uri } : undefined}
      style={styles.thumbnail}
      contentFit="cover"
      transition={200}
      cachePolicy="disk"
      onLoad={finish}
      onError={finish}
    />
  );
}

export default function GalleryScreen() {
  const [models, setModels] = useState<MPASModel[]>([]);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [domain, setDomain] = useState(DEFAULT_DOMAIN);
  const [catalog, setCatalog] = useState<MPASCatalog | null>(null);
  const [plotName, setPlotName] = useState<string | null>(null);
  const [hours, setHours] = useState<number[]>([]);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchModels().then(setModels).catch(() => {});
  }, []);

  const load = useCallback(async (force = false, signal?: AbortSignal) => {
    setError(null);
    try {
      const c = await fetchCatalog(model, domain, { force, signal });
      setCatalog(c);
      setPlotName(prev => (prev && c.plots.some(p => p.name === prev) ? prev : (c.plots.find(p => p.name.startsWith('cref')) ?? c.plots[0])?.name ?? null));
    } catch (e) {
      setCatalog(null);
      setError(e instanceof Error ? e.message : 'Failed to load MPAS data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [model, domain]);

  useEffect(() => {
    setLoading(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => load(false, ctl.signal), 400); // debounce chip taps
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load(true);
  };

  const plot = catalog?.plots.find(p => p.name === plotName) ?? null;

  // Check which images really exist, one by one. Debounced so quickly tapping
  // through chips doesn't queue requests; leaving a plot cancels what's left.
  useEffect(() => {
    setHours([]);
    if (!catalog || !plot) {
      setProbing(false);
      return;
    }
    setProbing(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      let found = 0;
      probeHours(catalog, plot, h => {
        found++;
        setHours(prev => [...prev, h].sort((a, b) => a - b));
      }, ctl.signal)
        .then(async () => {
          if (found || ctl.signal.aborted) return;
          // Newest advertised run has no images: fall back to the newest one that does.
          const run = await findRunWithImages(catalog, plot, 30, ctl.signal);
          if (run && !ctl.signal.aborted) setCatalog({ ...catalog, run });
        })
        .finally(() => {
          if (!ctl.signal.aborted) setProbing(false);
        });
    }, 600);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [catalog, plot]);

  const images = useMemo<MPASImage[]>(() => {
    if (!catalog || !plot) return [];
    return hours.map(hour => ({
      id: `${catalog.model}_${catalog.run}_${plot.name}_${hour}`,
      url: imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, hour),
      timestamp: `${formatRun(catalog.run)} +${hour.toString().padStart(2, '0')}h`,
      type: plot.label,
      region: catalog.model,
    }));
  }, [catalog, plot, hours]);

  const renderItem = ({ item }: { item: MPASImage }) => (
    <TouchableOpacity
      style={styles.item}
      onPress={() => router.push({ pathname: 'detail', params: { image: JSON.stringify(item) } })}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        <Thumb url={item.url} />
        <View style={styles.overlay}>
          <Text style={styles.typeLabel} numberOfLines={1}>{item.type}</Text>
          <Text style={styles.timeLabel}>{item.timestamp}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity key={key} style={[styles.filterButton, active && styles.filterButtonActive]} onPress={onPress}>
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.headerGradient}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>HRRR MPAS Viewer</Text>
          <Text style={styles.subtitle}>{catalog ? `RUN ${formatRun(catalog.run)}` : 'NOAA Rapid Refresh'}</Text>
        </View>
        <View style={styles.filters}>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Model</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterButtons}>
              {(models.length ? models : [{ key: DEFAULT_MODEL, label: DEFAULT_MODEL }]).map(m =>
                chip(m.key, m.label.replace(/\s*\(.*\)$/, ''), model === m.key, () => setModel(m.key))
              )}
            </ScrollView>
          </View>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Domain</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterButtons}>
              {DOMAINS.map(d => chip(d.id, d.label, domain === d.id, () => setDomain(d.id)))}
            </ScrollView>
          </View>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Variable</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterButtons}>
              {catalog?.plots.map(p => chip(p.name, p.label, plotName === p.name, () => setPlotName(p.name)))}
            </ScrollView>
          </View>
        </View>
      </LinearGradient>
    </View>
  );

  if (loading && !catalog) {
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
      {error && (
        <TouchableOpacity onPress={onRefresh}>
          <Text style={styles.loadingText}>{error}. Tap to retry.</Text>
        </TouchableOpacity>
      )}
      <FlatList
        data={images}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        numColumns={2}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        windowSize={3}
        updateCellsBatchingPeriod={400}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#00d4ff']} progressBackgroundColor="#1a1a2e" />
        }
        ListEmptyComponent={
          !error && catalog ? (
            probing ? (
              <ActivityIndicator style={styles.listHeader} color="#00d4ff" />
            ) : (
              <Text style={styles.loadingText}>
                NOAA hasn't published any images for this variable yet. Try another variable, domain or model.
              </Text>
            )
          ) : null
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
