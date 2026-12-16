import { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface MPASImage {
  id: string;
  url: string;
  timestamp: string;
  type: string;
  region: string;
}

export default function DetailScreen() {
  const { image } = useLocalSearchParams<{ image: string }>();
  const [imageData, setImageData] = useState<MPASImage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showControls, setShowControls] = useState(true);

  useEffect(() => {
    if (image) {
      try {
        const parsed = JSON.parse(image) as MPASImage;
        setImageData(parsed);
        setLoading(false);
      } catch {
        setError(true);
        setLoading(false);
      }
    }
  }, [image]);

  const handleImageLoad = useCallback(() => {
    setLoading(false);
  }, []);

  const handleImageError = useCallback(() => {
    setError(true);
    setLoading(false);
  }, []);

  const toggleControls = () => {
    setShowControls(!showControls);
  };

  if (!imageData) {
    return (
      <View style={styles.container}>
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00d4ff" />
            <Text style={styles.loadingText}>Loading image...</Text>
          </View>
        )}
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>Failed to load image</Text>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Text style={styles.backButtonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onTouchStart={toggleControls}
      >
        <View style={styles.imageWrapper}>
          {loading && (
            <View style={styles.imagePlaceholder}>
              <ActivityIndicator size="large" color="#00d4ff" />
            </View>
          )}
          <ExpoImage
            source={{ uri: imageData.url }}
            style={styles.fullImage}
            contentFit="contain"
            transition={300}
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
          {error && (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.errorText}>Failed to load image</Text>
            </View>
          )}
        </View>

        <View style={styles.infoPanel}>
          <LinearGradient colors={['#1a1a2e', '#16213e']} style={styles.infoGradient}>
            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>REGION</Text>
                <Text style={styles.infoValue}>{imageData.region.toUpperCase()}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>VARIABLE</Text>
                <Text style={styles.infoValue}>{imageData.type.toUpperCase()}</Text>
              </View>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>TIMESTAMP</Text>
                <Text style={styles.infoValue}>{imageData.timestamp}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>SOURCE</Text>
                <Text style={styles.infoValue}>NOAA HRRR MPAS</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        <View style={styles.urlPanel}>
          <Text style={styles.urlLabel}>IMAGE URL</Text>
          <Text style={styles.urlText}>{imageData.url}</Text>
        </View>
      </ScrollView>

      {showControls && (
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← Back to Gallery</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a192f',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 16,
    textAlign: 'center',
  },
  backButton: {
    marginTop: 24,
    paddingHorizontal: 32,
    paddingVertical: 12,
    backgroundColor: '#00d4ff',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#0a192f',
    fontSize: 16,
    fontWeight: '600',
  },
  imageWrapper: {
    width: SCREEN_WIDTH,
    minHeight: SCREEN_HEIGHT * 0.6,
    backgroundColor: '#112240',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#112240',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    minHeight: SCREEN_HEIGHT * 0.6,
  },
  infoPanel: {
    padding: 16,
    marginTop: 8,
  },
  infoGradient: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#233554',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoRowLast: {
    marginBottom: 0,
  },
  infoItem: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: '#8892b0',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  urlPanel: {
    padding: 16,
    paddingTop: 0,
  },
  urlLabel: {
    fontSize: 11,
    color: '#8892b0',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  urlText: {
    fontSize: 12,
    color: '#00d4ff',
    fontFamily: 'monospace',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingBottom: 32,
    backgroundColor: 'rgba(10, 25, 47, 0.95)',
    borderTopWidth: 1,
    borderTopColor: '#233554',
  },
});