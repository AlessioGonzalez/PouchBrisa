use crate::engine::*;
use image::RgbaImage;
use objc2::{AnyThread, rc::autoreleasepool};
use objc2_app_kit::NSImage;
use objc2_av_foundation::{
    AVAssetImageGenerator, AVMediaTypeAudio, AVMediaTypeSubtitle, AVMediaTypeVideo, AVURLAsset,
};
use objc2_core_foundation::{CGPoint, CGRect, CGSize};
use objc2_core_graphics::{CGBitmapContextCreate, CGColorSpace, CGContext, CGImage};
use objc2_core_media::CMTime;
use objc2_foundation::NSURL;
use std::{
    collections::{HashMap, HashSet},
    io,
};

pub struct Sample {
    pub id: usize,
    pub detail: String,
    pub(crate) seconds: i32,
    vector: Vec<u8>,
}
fn draw(image: &CGImage, limit: usize) -> Option<RgbaImage> {
    let w = CGImage::width(Some(image));
    let h = CGImage::height(Some(image));
    if w == 0 || h == 0 {
        return None;
    }
    let scale = (limit as f64 / w.max(h) as f64).min(1.0);
    let w = ((w as f64 * scale) as usize).max(1);
    let h = ((h as f64 * scale) as usize).max(1);
    let mut px = vec![0u8; w * h * 4];
    let space = CGColorSpace::new_device_rgb()?;
    // SAFETY: the aligned four-byte pixel array outlives the context, which is dropped before returning.
    let ctx =
        unsafe { CGBitmapContextCreate(px.as_mut_ptr().cast(), w, h, 8, w * 4, Some(&space), 1) }?;
    CGContext::draw_image(
        Some(&ctx),
        CGRect::new(CGPoint::new(0., 0.), CGSize::new(w as f64, h as f64)),
        Some(image),
    );
    drop(ctx);
    RgbaImage::from_raw(w as u32, h as u32, px)
}
fn features(img: &RgbaImage) -> Vec<u8> {
    image::imageops::resize(img, 16, 16, image::imageops::FilterType::Triangle)
        .pixels()
        .flat_map(|p| [p[0], p[1], p[2]])
        .collect()
}

// The synchronous AVFoundation methods run only on a background worker.
#[allow(deprecated)]
fn inspect(f: &Item, id: usize, limit: usize) -> Option<Sample> {
    if !f.unchanged() {
        return None;
    }
    let url = NSURL::from_file_path(&f.path)?;
    if f.kind == 1 {
        let photo = NSImage::initWithContentsOfURL(NSImage::alloc(), &url)?;
        // SAFETY: no optional destination rectangle, graphics context or hints.
        let cg = unsafe {
            photo.CGImageForProposedRect_context_hints(std::ptr::null_mut(), None, None)
        }?;
        let detail = format!(
            "{} × {}",
            CGImage::width(Some(&cg)),
            CGImage::height(Some(&cg))
        );
        let image = draw(&cg, limit)?;
        return Some(Sample {
            id,
            seconds: 0,
            detail,
            vector: features(&image),
        });
    }
    // SAFETY: AVFoundation receives a live local URL and finite times. Null actual-time is permitted.
    unsafe {
        let asset = AVURLAsset::URLAssetWithURL_options(&url, None);
        let duration = asset.duration().seconds();
        if !(0.01..864000.).contains(&duration) {
            return None;
        }
        let tracks = asset.tracksWithMediaType(AVMediaTypeVideo?);
        if tracks.is_empty() {
            return None;
        }
        let dim = tracks.objectAtIndex(0).naturalSize();
        let detail = format!(
            "{:.0} × {:.0} · {:.1} s · {} audio · {} subtítulos",
            dim.width,
            dim.height,
            duration,
            asset.tracksWithMediaType(AVMediaTypeAudio?).len(),
            asset.tracksWithMediaType(AVMediaTypeSubtitle?).len()
        );
        let generator = AVAssetImageGenerator::assetImageGeneratorWithAsset(&asset);
        generator.setMaximumSize(CGSize::new(limit as f64, limit as f64));
        generator.setAppliesPreferredTrackTransform(true);
        let mut vector = vec![];
        for i in [2, 5, 8] {
            let time = CMTime::with_seconds(duration * i as f64 / 10., 600);
            let cg = generator
                .copyCGImageAtTime_actualTime_error(time, std::ptr::null_mut())
                .ok()?;
            let frame = draw(&cg, limit)?;
            vector.extend(features(&frame));
        }
        Some(Sample {
            id,
            seconds: (duration as i32).max(1),
            detail,
            vector,
        })
    }
}

pub fn find(c: &mut Catalog, p: &Progress) -> io::Result<Vec<Vec<Sample>>> {
    let mut groups: Vec<Vec<Sample>> = vec![];
    let mut by_brightness: HashMap<(usize, i32, i32), Vec<usize>> = HashMap::new();
    let mut seen = HashSet::new();
    let mut failed = 0;
    for (id, f) in c.items.iter().enumerate() {
        p.check()?;
        if !matches!(f.kind, 1 | 2) || f.group.is_some_and(|g| !seen.insert(g)) {
            continue;
        }
        let Some(sample) = autoreleasepool(|_| inspect(f, id, 96)) else {
            failed += 1;
            continue;
        };
        let brightness =
            sample.vector.iter().map(|&x| x as i32).sum::<i32>() / sample.vector.len() as i32 / 16;
        let mut hit = None;
        'search: for level in brightness - 1..=brightness + 1 {
            for seconds in sample.seconds - 2..=sample.seconds + 2 {
                if let Some(bucket) = by_brightness.get(&(f.kind, level, seconds)) {
                    for &index in bucket {
                        let other = &groups[index][0];
                        let mut delta = 0;
                        let max = 14 * sample.vector.len();
                        for (a, b) in sample.vector.iter().zip(&other.vector) {
                            delta += a.abs_diff(*b) as usize;
                            if delta > max {
                                break;
                            }
                        }
                        if delta <= max {
                            hit = Some(index);
                            break 'search;
                        }
                    }
                }
            }
        }
        if let Some(g) = hit {
            groups[g].push(sample)
        } else {
            by_brightness
                .entry((f.kind, brightness, sample.seconds))
                .or_default()
                .push(groups.len());
            groups.push(vec![sample]);
        }
    }
    if failed > 0 {
        c.issues.insert("Sin vista previa multimedia", failed);
    }
    groups.retain(|g| g.len() > 1);
    Ok(groups)
}
