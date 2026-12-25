#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

// Returned file strings are borrowed until the catalog is destroyed.
// All char* replies must be released with pb_release_text.
typedef struct PBGate PBGate;
typedef struct PBReport PBReport;
typedef struct { const uint8_t *start; size_t length; } PBText;
typedef struct {
    PBText path, reason, app;
    uint64_t bytes, device, kind;
    int64_t modified, group, quick;
} PBItem;
PBGate *pb_gate(void);
void pb_drop_gate(PBGate *);
void pb_pause(const PBGate *, bool);
void pb_cancel(const PBGate *);
uint64_t pb_phase(const PBGate *);
uint64_t pb_seen(const PBGate *);
PBReport *pb_scan(const char *, const char *, const PBGate *);
void pb_drop_report(PBReport *);
size_t pb_count(const PBReport *);
bool pb_item(const PBReport *, size_t, PBItem *);
char *pb_summary(const PBReport *);
void pb_release_text(char *);
size_t pb_filter(const PBReport *,const char *,const char *,size_t *,size_t);
char *pb_compare(const PBReport *,const char *,const char *);
typedef int32_t (*PBTransfer)(void *,const char *,char *,size_t);
char *pb_move(const PBReport *,const char *,const PBGate *, PBTransfer, void *);

// Apps, leftovers and rebuildable folders. Selections are JSON arrays of row numbers.
typedef struct PBUpkeep PBUpkeep;
PBUpkeep *pb_upkeep(const char *,const char *,const PBGate *);
void pb_drop_upkeep(PBUpkeep *);
char *pb_upkeep_rows(const PBUpkeep *);
char *pb_upkeep_move(const PBUpkeep *,const char *,const PBGate *,PBTransfer,void *);

// Live readings. One sampler must not be used from two threads at once.
typedef struct PBSampler PBSampler;
PBSampler *pb_sampler(void);
void pb_drop_sampler(PBSampler *);
char *pb_sample(PBSampler *);
